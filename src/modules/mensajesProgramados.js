import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { whatsappClient } from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajes-programados.json';

export class MensajesProgramados {
  constructor() {
    this.programaciones = [];
    this.colaEscritura = Promise.resolve();

    const dataDir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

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
        return fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
      }).catch(error => log.error('Error guardando mensajes programados', error));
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
      if (!ENV.horarios.timezone) {
          return {
             now,
             dateStr: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
             timeStr: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
          };
      }

      try {
          const dateOptions = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
          const timeOptions = { timeZone: ENV.horarios.timezone, hour12: false, hour: '2-digit', minute: '2-digit' };

          const dateFormatter = new Intl.DateTimeFormat('en-CA', dateOptions); // YYYY-MM-DD
          const timeFormatter = new Intl.DateTimeFormat('en-US', timeOptions); // HH:mm

          let dateStr = dateFormatter.format(now);
          let [hour, minute] = timeFormatter.format(now).split(':');

          if (parseInt(hour) === 24) hour = '00';

          return { now, dateStr, timeStr: `${hour}:${minute}` };
      } catch (e) {
          // Fallback if timezone is broken
          return {
             now,
             dateStr: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
             timeStr: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
          };
      }
  }

  async verificarMensajes() {
      const { now, dateStr, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (prog.horaRecurrente === timeStr) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProgStr = prog.fechaHora.substring(0, 10);
              const horaProgStr = prog.fechaHora.substring(11, 16);

              if (dateStr === fechaProgStr && timeStr === horaProgStr && !prog.enviado) {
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

      // Chunked message dispatch
      const chunkSize = 3;
      for (let i = 0; i < prog.destinos.length; i += chunkSize) {
          const chunk = prog.destinos.slice(i, i + chunkSize);

          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunkSize < prog.destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          await this.guardarDatos();
      }
  }
}

export const mensajesProgramados = new MensajesProgramados();
