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
      if (!ENV.horarios.timezone) {
          return {
              now,
              dateStr: now.toISOString().split('T')[0],
              timeStr: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
          };
      }

      try {
          const dateOpts = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
          const timeOpts = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };

          const dateFormatter = new Intl.DateTimeFormat('en-CA', dateOpts);
          const timeFormatter = new Intl.DateTimeFormat('en-US', timeOpts);

          const dateStr = dateFormatter.format(now);
          const timeParts = timeFormatter.formatToParts(now);

          let hourStr = timeParts.find(p => p.type === 'hour').value;
          if (hourStr === '24') hourStr = '00';
          const minStr = timeParts.find(p => p.type === 'minute').value;
          const timeStr = `${hourStr}:${minStr}`;

          return { now, dateStr, timeStr };
      } catch (e) {
          log.error('Error calculando zona horaria, usando local', e);
          return {
              now,
              dateStr: now.toISOString().split('T')[0],
              timeStr: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
          };
      }
  }

  async verificarMensajes() {
      const { now, dateStr, timeStr } = this._getNowZoned();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (timeStr === prog.horaRecurrente) {
                  enviar = true;
              }
          } else {
              const fechaProg = new Date(prog.fechaHora);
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

export default new MensajesProgramados();
