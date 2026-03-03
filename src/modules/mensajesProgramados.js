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

  async guardarDatos() {
      try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programaciones, null, 2));
      } catch (error) {
        log.error('Error guardando mensajes programados', error);
      }
  }

  async agregarProgramacion(prog) {
      this.programaciones.push(prog);
      await this.guardarDatos();
  }

  async eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      await this.guardarDatos();
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  async verificarMensajes() {
      const formatter = new Intl.DateTimeFormat('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: ENV.horarios.timezone
      });
      const dateFormatter = new Intl.DateTimeFormat('en-US', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          timeZone: ENV.horarios.timezone
      });

      const ahora = new Date();
      const timeString = formatter.format(ahora);
      const [currentHour, currentMinute] = timeString.split(':').map(Number);

      const dateParts = dateFormatter.formatToParts(ahora);
      const year = dateParts.find(p => p.type === 'year').value;
      const month = dateParts.find(p => p.type === 'month').value;
      const day = dateParts.find(p => p.type === 'day').value;
      const currentDateString = `${year}-${month}-${day}`;

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':').map(Number);
              if (currentHour === hora && currentMinute === minuto && prog.ultimoEnvio !== currentDateString) {
                  enviar = true;
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              // Use standard Date comparisons for one-time messages
              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              if (prog.recurrente) {
                  prog.ultimoEnvio = currentDateString;
              }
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
      }
      await this.guardarDatos();
  }
}

export default new MensajesProgramados();
