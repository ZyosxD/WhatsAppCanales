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
          return { now, dateStr: '', timeStr: '' };
      }

      const options = {
          timeZone: ENV.horarios.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
      };

      const parts = new Intl.DateTimeFormat('en-US', options).formatToParts(now);
      const tzNow = {};
      parts.forEach(({ type, value }) => {
          tzNow[type] = value;
      });

      // Handle '24' to '00' mapping for hour
      let hour = tzNow.hour;
      if (hour === '24') hour = '00';

      const timeStr = `${hour}:${tzNow.minute}`;
      const dateStr = `${tzNow.year}-${tzNow.month}-${tzNow.day}`;

      return { now, dateStr, timeStr, hour: parseInt(hour, 10), minute: parseInt(tzNow.minute, 10) };
  }

  async verificarMensajes() {
      const zoned = this._getNowZoned();
      const ahora = new Date(); // still need raw Date for relative comparisons

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (zoned.timeStr) {
                  if (zoned.hour === parseInt(hora) && zoned.minute === parseInt(minuto)) {
                      enviar = true;
                  }
              } else {
                  if (ahora.getHours() === parseInt(hora) && ahora.getMinutes() === parseInt(minuto)) {
                      enviar = true;
                  }
              }
          } else {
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

      for (const destino of prog.destinos) {
          await whatsappClient.enviarMensaje(destino, prog.mensaje);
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
