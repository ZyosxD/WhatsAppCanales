import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/mensajes-programados.json';

import { ENV } from '../utils/env.js';

class MensajesProgramados {
  constructor() {
    this.programaciones = [];
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
    this.iniciarChecker();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.programaciones = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
      } catch (error) {
        log.error('Error guardando mensajes programados', error);
      }
    }).catch(error => {
      log.error('Error en cola de escritura de mensajes programados', error);
    });
    return this.colaEscritura;
  }

  async agregarProgramacion(prog) {
      this.programaciones.push(prog);
      await this.guardarDatos();
  }

  async eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      await this.guardarDatos();
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  _getNowZoned() {
      const now = new Date();
      if (!ENV.horarios.timezone) {
          const dateStr = now.toISOString().split('T')[0];
          const timeStr = now.toTimeString().substring(0, 5);
          return { now, dateStr, timeStr };
      }
      const opts = { timeZone: ENV.horarios.timezone, hour12: false };
      const dateStr = new Intl.DateTimeFormat('en-CA', { ...opts, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
      let timeStr = new Intl.DateTimeFormat('en-US', { ...opts, hour: '2-digit', minute: '2-digit' }).format(now);
      // Fix midnight "24" to "00"
      if (timeStr.startsWith('24:')) {
          timeStr = '00:' + timeStr.substring(3);
      }
      return { now, dateStr, timeStr };
  }

  async verificarMensajes() {
      const { now, dateStr, timeStr } = this._getNowZoned();
      const ahora = now;

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (timeStr === prog.horaRecurrente && prog.ultimoEnvio !== dateStr) {
                  enviar = true;
                  prog.ultimoEnvio = dateStr;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog);
          }
      }
  }

  async ejecutarEnvio(prog) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);
      const destinos = prog.destinos;

      // Chunked dispatch strategy (chunk size 3) with 1000ms delay
      for (let i = 0; i < destinos.length; i += 3) {
          const chunk = destinos.slice(i, i + 3);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));
          if (i + 3 < destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
      }
      await this.guardarDatos();
  }
}

export default new MensajesProgramados();
