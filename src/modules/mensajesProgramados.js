import fs from 'fs/promises';
import { log } from '../utils/logger.js';
import { whatsappClient } from './whatsappClient.js';
import { ENV } from '../utils/env.js';

class MensajesProgramados {
  constructor() {
    this.dataFile = 'data/mensajes-programados.json';
    this.programados = [];
    this.intervalId = null;
    this.colaEscritura = Promise.resolve();
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      this.programados = JSON.parse(data);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        log.error('Error inicializando mensajes programados', error);
      }
    }
    this.iniciarProcesador();
  }

  async guardar() {
    this.colaEscritura = this.colaEscritura.then(() =>
      fs.writeFile(this.dataFile, JSON.stringify(this.programados, null, 2), 'utf8')
    ).catch(err => log.error('Error guardando mensajes programados', err));
    return this.colaEscritura;
  }

  _getNowZoned() {
    const ahora = new Date();

    let optsDate = { year: 'numeric', month: '2-digit', day: '2-digit' };
    let optsTime = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };

    if (ENV.horarios.timezone && ENV.horarios.timezone !== '') {
       optsDate.timeZone = ENV.horarios.timezone;
       optsTime.timeZone = ENV.horarios.timezone;
    }

    const dtfDate = new Intl.DateTimeFormat('en-CA', optsDate); // YYYY-MM-DD
    const dtfTime = new Intl.DateTimeFormat('en-US', optsTime);

    const dateStr = dtfDate.format(ahora);
    let timeStr = dtfTime.format(ahora);
    if (timeStr.startsWith('24')) {
        timeStr = '00' + timeStr.substring(2);
    }
    return { now: ahora, dateStr, timeStr };
  }

  iniciarProcesador() {
    if (this.intervalId) clearInterval(this.intervalId);

    // Revisar cada minuto
    this.intervalId = setInterval(async () => {
       const { dateStr, timeStr } = this._getNowZoned();

       for (const prog of this.programados) {
          if (!prog.activo) continue;

          let debeEjecutar = false;
          if (prog.recurrente) {
             if (prog.horaRecurrente === timeStr) debeEjecutar = true;
          } else if (prog.fechaHora) {
             const progDate = prog.fechaHora.substring(0, 10);
             const progTime = prog.fechaHora.substring(11, 16);
             if (progDate === dateStr && progTime === timeStr) debeEjecutar = true;
          }

          if (debeEjecutar) {
             await this.ejecutarEnvio(prog);
             if (!prog.recurrente) {
                prog.activo = false;
                await this.guardar();
             }
          }
       }
    }, 60000);
  }

  async ejecutarEnvio(prog) {
    if (!prog.destinos || prog.destinos.length === 0) return;
    log.info(`Ejecutando mensaje programado [${prog.id}] a ${prog.destinos.length} destinos...`);

    // Enviar en chunks de a 3 (Promise.all)
    const chunkSize = 3;
    for (let i = 0; i < prog.destinos.length; i += chunkSize) {
        const chunk = prog.destinos.slice(i, i + chunkSize);
        await Promise.all(chunk.map(d => whatsappClient.enviarMensaje(d, prog.mensaje)));
        if (i + chunkSize < prog.destinos.length) {
           await new Promise(r => setTimeout(r, 1000)); // Delay between batches
        }
    }
    log.success(`Mensaje programado [${prog.id}] completado.`);
  }

  async agregarProgramado(progObj) {
     this.programados.push(progObj);
     await this.guardar();
  }
}

export const mensajesProgramados = new MensajesProgramados();
