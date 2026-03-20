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

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  agregarProgramacion(prog) {
      this.programaciones.push(prog);
      this.guardarDatos();
  }

  eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      this.guardarDatos();
  }

  async verificarMensajes() {
      const ahora = new Date();

      const dateOptions = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
      const timeOptions = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };

      const todayString = new Intl.DateTimeFormat('en-CA', dateOptions).format(ahora); // YYYY-MM-DD

      const parts = new Intl.DateTimeFormat('en-US', timeOptions).formatToParts(ahora);
      let currentHour = parts.find(p => p.type === 'hour').value;
      const currentMinute = parts.find(p => p.type === 'minute').value;
      if (currentHour === '24') currentHour = '00';
      const currentTimeString = `${currentHour.padStart(2, '0')}:${currentMinute.padStart(2, '0')}`;

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check if it's already sent today
              if (prog.ultimoEnvio === todayString) {
                  continue;
              }

              if (currentTimeString === prog.horaRecurrente) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog, todayString);
          }
      }
  }

  async ejecutarEnvio(prog, todayString) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      // Chunked dispatch strategy
      const chunkSize = 3;
      for (let i = 0; i < prog.destinos.length; i += chunkSize) {
          const chunk = prog.destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunkSize < prog.destinos.length) {
             await new Promise(r => setTimeout(r, 1000));
          }
      }

      if (prog.recurrente) {
          prog.ultimoEnvio = todayString;
          this.guardarDatos();
      } else {
          prog.enviado = true;
          prog.activo = false;
          this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
