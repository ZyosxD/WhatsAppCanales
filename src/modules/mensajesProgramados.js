import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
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

  async verificarMensajes() {
      const ahora = new Date();
      const hoyStr = ahora.toDateString();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              if (prog.ultimoEnvio === hoyStr) continue;

              // Check time match (HH:mm)
              if (prog.horaRecurrente) {
                  const [hora, minuto] = prog.horaRecurrente.split(':');
                  if (ahora.getHours() === parseInt(hora) && ahora.getMinutes() === parseInt(minuto)) {
                      enviar = true;
                  }
              }
          } else {
              // Specific date/time
              if (prog.fechaHora) {
                  const fechaProg = new Date(prog.fechaHora);
                  // Check if time is passed or is now (within 1 minute tolerance or just passed)
                  // To avoid resending, we check if not sent.
                  if (ahora >= fechaProg && !prog.enviado) {
                      enviar = true;
                  }
              }
          }

          if (enviar) {
              await this.ejecutarEnvio(prog, hoyStr);
          }
      }
  }

  async ejecutarEnvio(prog, hoyStr) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      for (const destino of prog.destinos) {
          await whatsappClient.enviarMensaje(destino, prog.mensaje);
          // Simple delay to avoid block if many destinations
          await new Promise(r => setTimeout(r, 1000));
      }

      if (prog.recurrente) {
          prog.ultimoEnvio = hoyStr;
      } else {
          prog.enviado = true;
          prog.activo = false;
      }
      this.guardarDatos();
  }

  crearProgramacion(mensaje, destinos, fechaHora, recurrente = false, horaRecurrente = null) {
      const id = `prog_${Date.now()}`;
      const nuevaProgramacion = {
          id,
          mensaje,
          destinos,
          fechaHora: fechaHora ? new Date(fechaHora).toISOString() : null,
          recurrente,
          horaRecurrente,
          activo: true,
          enviado: false
      };
      this.programaciones.push(nuevaProgramacion);
      this.guardarDatos();
      log.success(`Mensaje programado creado: ${id}`);
      return id;
  }

  eliminarProgramacion(id) {
      const index = this.programaciones.findIndex(p => p.id === id);
      if (index !== -1) {
          this.programaciones.splice(index, 1);
          this.guardarDatos();
          log.success(`Mensaje programado eliminado: ${id}`);
          return true;
      }
      return false;
  }

  obtenerProgramaciones() {
      return this.programaciones;
  }
}

export default new MensajesProgramados();
