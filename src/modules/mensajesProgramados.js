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
      let timeStr = "";
      let dateStr = "";

      const optsTime = { hour: 'numeric', minute: 'numeric', hour12: false };
      const optsDate = { year: 'numeric', month: '2-digit', day: '2-digit' };

      if (ENV.horarios.timezone) {
          optsTime.timeZone = ENV.horarios.timezone;
          optsDate.timeZone = ENV.horarios.timezone;
      }

      try {
          timeStr = new Intl.DateTimeFormat('en-US', optsTime).format(now);
          if (timeStr.startsWith('24:')) {
              timeStr = '00:' + timeStr.split(':')[1];
          }
          dateStr = new Intl.DateTimeFormat('en-CA', optsDate).format(now);
      } catch(e) {
          log.error("Error formatting date", e);
          timeStr = `${now.getHours()}:${now.getMinutes()}`;
          dateStr = now.toISOString().split('T')[0];
      }

      return { now, dateStr, timeStr };
  }

  async verificarMensajes() {
      const { now: ahora, timeStr } = this._getNowZoned();
      const [nowH, nowM] = timeStr.split(':').map(Number);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':').map(Number);
              if (nowH === hora && nowM === minuto) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              // Check if time is passed or is now (within 1 minute tolerance or just passed)
              // To avoid resending, we check if not sent.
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
