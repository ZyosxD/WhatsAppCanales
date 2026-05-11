import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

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

  _getNowZoned() {
      const now = new Date();
      if (!ENV.horarios.timezone) {
          return { now, dateStr: now.toDateString(), timeStr: `${now.getHours()}:${now.getMinutes()}` };
      }
      try {
          const formatter = new Intl.DateTimeFormat('en-US', {
              timeZone: ENV.horarios.timezone,
              hour12: false,
              hour: 'numeric',
              minute: 'numeric'
          });

          let parts = formatter.formatToParts(now);
          let hour = parts.find(p => p.type === 'hour').value;
          let minute = parts.find(p => p.type === 'minute').value;

          // To prevent timezone parsing errors during midnight, the output of '24' for the hour is explicitly remapped to '00'
          if (hour === '24') {
              hour = '00';
          }
          return { now, dateStr: now.toDateString(), timeStr: `${hour}:${minute}` };
      } catch (e) {
          log.error('Error in _getNowZoned', e);
          return { now, dateStr: now.toDateString(), timeStr: `${now.getHours()}:${now.getMinutes()}` };
      }
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  async verificarMensajes() {
      const { now: ahora, timeStr } = this._getNowZoned();
      const [nowHourStr, nowMinuteStr] = timeStr.split(':');
      const nowHour = parseInt(nowHourStr);
      const nowMinute = parseInt(nowMinuteStr);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (nowHour === parseInt(hora) && nowMinute === parseInt(minuto)) {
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
