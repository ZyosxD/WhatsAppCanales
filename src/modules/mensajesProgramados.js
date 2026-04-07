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
          return fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2)).catch(error => {
              log.error('Error guardando mensajes programados', error);
          });
      });
  }

  agregarProgramacion(prog) {
      this.programaciones.push(prog);
      this.guardarDatos();
  }

  eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      this.guardarDatos();
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      try {
          const tz = ENV.horarios.timezone || 'UTC';

          const formatterDate = new Intl.DateTimeFormat('en-CA', {
              timeZone: tz,
              year: 'numeric',
              month: '2-digit',
              day: '2-digit'
          });
          dateStr = formatterDate.format(now);

          const formatterTime = new Intl.DateTimeFormat('en-US', {
              timeZone: tz,
              hour: '2-digit',
              minute: '2-digit',
              hour12: false
          });
          timeStr = formatterTime.format(now);
          // Handle 24->00 edge case
          if (timeStr.startsWith('24:')) {
              timeStr = '00:' + timeStr.split(':')[1];
          }

      } catch (e) {
          // Fallback
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.toTimeString().substring(0, 5);
      }

      return { now, dateStr, timeStr };
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  async verificarMensajes() {
      const { dateStr, timeStr, now } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (prog.horaRecurrente === timeStr) {
                  enviar = true;
              }
          } else {
              const fechaProgStr = prog.fechaHora.split('T')[0];
              const horaProgStr = prog.fechaHora.split('T')[1]?.substring(0, 5) || '00:00';

              if (fechaProgStr === dateStr && horaProgStr === timeStr && !prog.enviado) {
                  enviar = true;
              } else if (fechaProgStr < dateStr && !prog.enviado) {
                  enviar = true; // send if passed day and wasn't sent
              } else if (fechaProgStr === dateStr && horaProgStr < timeStr && !prog.enviado) {
                  enviar = true; // send if passed time today
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog);
          }
      }
  }

  async ejecutarEnvio(prog) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      const chunkSize = 3;
      const delay = ms => new Promise(r => setTimeout(r, ms));

      for (let i = 0; i < prog.destinos.length; i += chunkSize) {
          const chunk = prog.destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunkSize < prog.destinos.length) {
              await delay(1000);
          }
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
