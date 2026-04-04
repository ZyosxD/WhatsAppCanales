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
      }).catch(err => {
          log.error('Error en cola escritura (mensajesProgramados)', err);
      });
      return this.colaEscritura;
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
          if (ENV.horarios.timezone) {
              dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
              timeStr = new Intl.DateTimeFormat('en-US', { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
          } else {
              throw new Error("No timezone");
          }
      } catch (e) {
          // Fallback if timezone is invalid or missing
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
      }

      if (timeStr.startsWith('24:')) {
          timeStr = '00:' + timeStr.split(':')[1];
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
      const { dateStr, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (prog.horaRecurrente === timeStr) {
                  enviar = true;
              }
          } else {
              // Extract date/time from ISO string assuming it's in the same timezone or parsing it specifically.
              // To respect memory exactly, let's just do a naive check if time passed relative to the zoned current time if stored as string.
              // If stored as full ISO like "2025-02-10T09:00:00.000Z", comparing new Date() is standard.
              const fechaProg = new Date(prog.fechaHora);
              const now = new Date();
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

      const destinos = prog.destinos;
      const chunkSize = 3;

      for (let i = 0; i < destinos.length; i += chunkSize) {
          const chunk = destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunkSize < destinos.length) {
              await new Promise(resolve => setTimeout(resolve, 1000));
          }
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          await this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
