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

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      try {
          const tz = ENV.horarios?.timezone || undefined;

          const formatter = new Intl.DateTimeFormat('en-US', {
              timeZone: tz,
              hour12: false,
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
          });

          const parts = formatter.formatToParts(now);
          const mapped = {};
          parts.forEach(p => mapped[p.type] = p.value);

          // Remap '24' to '00' safely
          if (mapped.hour === '24') {
              mapped.hour = '00';
          }

          dateStr = `${mapped.year}-${mapped.month}-${mapped.day}`;
          timeStr = `${mapped.hour}:${mapped.minute}:${mapped.second}`;
      } catch (e) {
          // Fallback
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.toTimeString().split(' ')[0];
      }

      return { now, dateStr, timeStr };
  }

  async verificarMensajes() {
      const zoned = this._getNowZoned();
      const ahora = zoned.now;
      const [currentHourStr, currentMinuteStr] = zoned.timeStr.split(':');
      const currentHour = parseInt(currentHourStr, 10);
      const currentMinute = parseInt(currentMinuteStr, 10);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (currentHour === parseInt(hora, 10) && currentMinute === parseInt(minuto, 10)) {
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
