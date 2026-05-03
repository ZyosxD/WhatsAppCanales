import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajes-programados.json';

class MensajesProgramados {
  constructor() {
    this.programaciones = [];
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
      try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
      } catch (error) {
        log.error('Error guardando mensajes programados', error);
      }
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
          return { now, dateStr: null, timeStr: null };
      }
      try {
          const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
          let timeStr = new Intl.DateTimeFormat('en-US', { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
          // Remap midnight '24' to '00'
          if (timeStr.startsWith('24:')) {
              timeStr = '00' + timeStr.substring(2);
          }
          return { now, dateStr, timeStr };
      } catch (e) {
          return { now, dateStr: null, timeStr: null };
      }
  }

  async verificarMensajes() {
      const { now, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm) against zoned timeStr, or fallback to locale
              if (timeStr) {
                  if (prog.horaRecurrente === timeStr) enviar = true;
              } else {
                  const [hora, minuto] = prog.horaRecurrente.split(':');
                  if (now.getHours() === parseInt(hora) && now.getMinutes() === parseInt(minuto)) {
                      enviar = true;
                  }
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
