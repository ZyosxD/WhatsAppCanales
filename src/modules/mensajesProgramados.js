import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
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

  guardarDatos() {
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
      const tz = process.env.TIMEZONE || '';
      let dateParts = [];
      try {
          const options = {
              year: 'numeric', month: '2-digit', day: '2-digit',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
              hour12: false
          };
          if (tz) options.timeZone = tz;
          const formatter = new Intl.DateTimeFormat('en-CA', options);
          dateParts = formatter.formatToParts(now);
      } catch (e) {
          const formatter = new Intl.DateTimeFormat('en-CA', {
              year: 'numeric', month: '2-digit', day: '2-digit',
              hour: '2-digit', minute: '2-digit', second: '2-digit',
              hour12: false
          });
          dateParts = formatter.formatToParts(now);
      }
      const parts = {};
      dateParts.forEach(p => parts[p.type] = p.value);
      if (parts.hour === '24') parts.hour = '00';
      const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
      const timeStr = `${parts.hour}:${parts.minute}`;
      return { now, dateStr, timeStr };
  }

  async verificarMensajes() {
      const { now, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              if (prog.horaRecurrente === timeStr) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              // Check if time is passed or is now (within 1 minute tolerance or just passed)
              // To avoid resending, we check if not sent.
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

      for (const destino of prog.destinos) {
          await whatsappClient.enviarMensaje(destino, prog.mensaje);
          // Simple delay to avoid block if many destinations
          await new Promise(r => setTimeout(r, 1000));
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
