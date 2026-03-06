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
      // Get current date in configured timezone, fallback to local
      const opts = { timeZone: ENV.horarios.timezone || undefined };
      const ahora = new Date();
      // Ensure we are comparing parts locally to the timezone
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: ENV.horarios.timezone || undefined,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const parts = formatter.formatToParts(ahora);
      const getPart = (type) => parts.find(p => p.type === type)?.value;
      const hour = parseInt(getPart('hour'));
      const minute = parseInt(getPart('minute'));
      const year = getPart('year');
      const month = getPart('month');
      const day = getPart('day');
      const todayISO = `${year}-${month}-${day}`;

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [progHora, progMinuto] = prog.horaRecurrente.split(':');
              if (hour === parseInt(progHora) && minute === parseInt(progMinuto)) {
                  // Only send once per day
                  if (prog.ultimoEnvio !== todayISO) {
                      enviar = true;
                  }
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              // Compare with current UTC time since fechaHora is UTC
              if (ahora.getTime() >= fechaProg.getTime() && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog, todayISO);
          }
      }
  }

  async ejecutarEnvio(prog, todayISO) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      // Chunk size of 3 with 1000ms delay between batches
      const chunk = 3;
      for (let i = 0; i < prog.destinos.length; i += chunk) {
          const destinosBatch = prog.destinos.slice(i, i + chunk);
          await Promise.all(destinosBatch.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));

          if (i + chunk < prog.destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
          this.guardarDatos();
      } else {
          // Record last sent to prevent multiple sends on same day
          prog.ultimoEnvio = todayISO || new Date().toISOString().split('T')[0];
          this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
