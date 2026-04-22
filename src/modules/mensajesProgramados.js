import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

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

  async guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(async () => {
          try {
              await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
          } catch (error) {
              log.error('Error guardando mensajes programados', error);
          }
      });
      return this.colaEscritura;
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
      let tz = ENV.horarios.timezone;
      if (!tz) {
          // fallback if timezone missing
          return { now, dateStr: now.toISOString().split('T')[0], timeStr: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}` };
      }
      try {
          const dtfDate = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
          const dateStr = dtfDate.format(now);

          const dtfTime = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false });
          let timeParts = dtfTime.format(now).split(':');
          let hr = timeParts[0];
          if (hr === '24') hr = '00';
          const timeStr = `${hr.padStart(2, '0')}:${timeParts[1].padStart(2, '0')}`;

          return { now, dateStr, timeStr };
      } catch (e) {
          return { now, dateStr: now.toISOString().split('T')[0], timeStr: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}` };
      }
  }

  async verificarMensajes() {
      const { now, dateStr, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              if (timeStr === prog.horaRecurrente) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              if (now >= fechaProg && !prog.enviado) {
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

      const chunk_size = 3;
      for (let i = 0; i < prog.destinos.length; i += chunk_size) {
          const chunk = prog.destinos.slice(i, i + chunk_size);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));
          // Delay to avoid block
          await new Promise(r => setTimeout(r, 1000));
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          await this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
