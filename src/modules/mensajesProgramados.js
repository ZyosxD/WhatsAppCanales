import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajes-programados.json';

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

  guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(() => {
      return fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2))
        .catch(err => log.error('Error guardando mensajes programados', err));
    });
    return this.colaEscritura;
  }

  _getNowZoned() {
    const now = new Date();
    try {
      if (!ENV.horarios.timezone) throw new Error('No timezone');

      const dateOptions = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
      const timeOptions = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };

      let dateStr = new Intl.DateTimeFormat('en-CA', dateOptions).format(now);
      let timeStr = new Intl.DateTimeFormat('en-US', timeOptions).format(now);

      if (timeStr.startsWith('24:')) {
          timeStr = '00:' + timeStr.split(':')[1];
      }

      return { now, dateStr, timeStr };
    } catch (e) {
      // Fallback
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0].substring(0, 5);
      return { now, dateStr, timeStr };
    }
  }

  iniciarChecker() {
    // Check every minute
    cron.schedule('* * * * *', async () => {
      if (!whatsappClient.estaConectado()) return;

      const { dateStr, timeStr } = this._getNowZoned();
      let modificados = false;

      for (const prog of this.programaciones) {
        if (!prog.activo) continue;

        let debeEnviar = false;

        if (prog.recurrente) {
          if (prog.horaRecurrente === timeStr) debeEnviar = true;
        } else if (prog.fechaHora) {
          try {
            const progDateStr = prog.fechaHora.split('T')[0];
            const progTimeStr = prog.fechaHora.split('T')[1].substring(0, 5);
            if (dateStr === progDateStr && timeStr === progTimeStr) {
                debeEnviar = true;
                prog.activo = false; // Run once
                modificados = true;
            }
          } catch(e){}
        }

        if (debeEnviar) {
          await this.ejecutarEnvio(prog);
        }
      }

      if (modificados) this.guardarDatos();
    });
  }

  async ejecutarEnvio(prog) {
    log.info(`Ejecutando mensaje programado: ${prog.id}`);

    // Chunk size 3
    const chunkSize = 3;
    for (let i = 0; i < prog.destinos.length; i += chunkSize) {
      const chunk = prog.destinos.slice(i, i + chunkSize);

      const promises = chunk.map(id => whatsappClient.enviarMensaje(id, prog.mensaje));
      await Promise.all(promises);

      if (i + chunkSize < prog.destinos.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }
    log.success(`Mensaje programado ${prog.id} enviado a ${prog.destinos.length} destinos.`);
  }
}

export default new MensajesProgramados();
