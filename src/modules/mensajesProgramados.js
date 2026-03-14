import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { atomicWriteFileSync } from '../utils/fileUtils.js';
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
        atomicWriteFileSync(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
      } catch (error) {
        log.error('Error guardando mensajes programados', error);
      }
  }

  agregarProgramacion(prog) {
      this.programaciones.push(prog);
      this.guardarDatos();
  }

  eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      this.guardarDatos();
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  async verificarMensajes() {
      const timezone = ENV.horarios?.timezone || 'America/New_York';
      const formatterDate = new Intl.DateTimeFormat('en-CA', { timeZone: timezone });
      const currentFormattedDate = formatterDate.format(new Date());

      const formatterTime = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
      });
      const timeParts = formatterTime.formatToParts(new Date());
      const hour = parseInt(timeParts.find(p => p.type === 'hour').value, 10);
      const minute = parseInt(timeParts.find(p => p.type === 'minute').value, 10);

      const ahora = new Date();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [h, m] = prog.horaRecurrente.split(':');
              if (hour === parseInt(h) && minute === parseInt(m)) {
                  if (prog.ultimoEnvio !== currentFormattedDate) {
                      enviar = true;
                  }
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
              await this.ejecutarEnvio(prog, currentFormattedDate);
          }
      }
  }

  async ejecutarEnvio(prog, currentFormattedDate) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      const chunkSize = 3;
      for (let i = 0; i < prog.destinos.length; i += chunkSize) {
          const chunk = prog.destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunkSize < prog.destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }

      if (prog.recurrente) {
          prog.ultimoEnvio = currentFormattedDate;
      } else {
          prog.enviado = true;
          prog.activo = false;
      }
      this.guardarDatos();
  }
}

export default new MensajesProgramados();
