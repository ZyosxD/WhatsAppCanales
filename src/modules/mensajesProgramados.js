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

  async verificarMensajes() {
      const timezone = ENV.horarios.timezone || 'UTC';

      // Get current date YYYY-MM-DD in timezone
      const fechaHoy = new Date().toLocaleDateString('en-CA', { timeZone: timezone });

      // Get current time in timezone
      const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
      });
      const parts = formatter.formatToParts(new Date());
      const horaActual = parseInt(parts.find(p => p.type === 'hour').value);
      const minutoActual = parseInt(parts.find(p => p.type === 'minute').value);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':');

              if (horaActual === parseInt(hora) && minutoActual === parseInt(minuto)) {
                  // Check ultimoEnvio
                  if (prog.ultimoEnvio !== fechaHoy) {
                      enviar = true;
                  }
              }
          } else {
              // Specific date/time
              // Parsing Date string is tricky with timezones.
              // Assuming input date/time is meant to be in the configured timezone.
              const fechaProg = new Date(prog.fechaHora);
              const ahora = new Date();

              // For simplicity in one-time messages, we rely on standard Date comparison
              // but this might be off if server is UTC and input was local.
              // A better way for one-time messages is checking if we passed the timestamp.
              // If user inputs ISO string, it includes timezone or is UTC.
              // If user inputs "YYYY-MM-DD HH:mm", `new Date()` treats it as local (server time).

              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog, fechaHoy);
          }
      }
  }

  async ejecutarEnvio(prog, fechaHoy) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      for (const destino of prog.destinos) {
          await whatsappClient.enviarMensaje(destino, prog.mensaje);
          // Simple delay to avoid block if many destinations
          await new Promise(r => setTimeout(r, 1000));
      }

      if (prog.recurrente) {
          prog.ultimoEnvio = fechaHoy;
      } else {
          prog.enviado = true;
          prog.activo = false;
      }
      this.guardarDatos();
  }

  // New Methods

  agregarProgramacion(nuevoProg) {
      const id = `prog_${Date.now()}`;
      const prog = {
          id,
          mensaje: nuevoProg.mensaje,
          destinos: nuevoProg.destinos,
          fechaHora: nuevoProg.fechaHora, // for one-time
          recurrente: nuevoProg.recurrente || false,
          horaRecurrente: nuevoProg.horaRecurrente, // for recurrent
          activo: true,
          enviado: false,
          ultimoEnvio: null
      };
      this.programaciones.push(prog);
      this.guardarDatos();
      log.success(`Programación agregada: ${id}`);
      return id;
  }

  eliminarProgramacion(id) {
      const idx = this.programaciones.findIndex(p => p.id === id);
      if (idx !== -1) {
          this.programaciones.splice(idx, 1);
          this.guardarDatos();
          log.success(`Programación eliminada: ${id}`);
          return true;
      }
      return false;
  }

  listarProgramaciones() {
      return this.programaciones;
  }
}

export default new MensajesProgramados();
