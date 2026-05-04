import fs from 'fs';
import cron from 'node-cron';
import { whatsappClient } from './whatsappClient.js';
import { env } from '../utils/env.js';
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
      try {
          if (!env.horarios.timezone) {
              return { now: new Date(), dateStr: null, timeStr: null };
          }
          const now = new Date();
          const dFormat = new Intl.DateTimeFormat('en-CA', { timeZone: env.horarios.timezone });
          const tFormat = new Intl.DateTimeFormat('en-US', { timeZone: env.horarios.timezone, hour12: false, hour: 'numeric', minute: 'numeric' });

          let timeStr = tFormat.format(now); // e.g. "24:30" or "00:30"
          if (timeStr.startsWith('24:')) {
              timeStr = '00:' + timeStr.split(':')[1];
          }

          return {
              now,
              dateStr: dFormat.format(now), // "YYYY-MM-DD"
              timeStr
          };
      } catch (e) {
          log.error('Error timezone in_getNowZoned', e);
          return { now: new Date(), dateStr: null, timeStr: null };
      }
  }

  async verificarMensajes() {
      const { now, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              if (timeStr) {
                  const [hora, minuto] = prog.horaRecurrente.split(':');
                  const [hNow, mNow] = timeStr.split(':');
                  if (parseInt(hNow) === parseInt(hora) && parseInt(mNow) === parseInt(minuto)) {
                      enviar = true;
                  }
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

export const mensajesProgramados = new MensajesProgramados();
export default mensajesProgramados;
