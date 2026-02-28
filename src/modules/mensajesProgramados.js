import fs from 'fs';
import { ENV } from '../utils/env.js';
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
      const timezone = ENV.horarios.timezone;
      const options = { timeZone: timezone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
      const formatter = new Intl.DateTimeFormat('en-US', options);

      const parts = formatter.formatToParts(new Date());
      const dict = {};
      parts.forEach(p => dict[p.type] = p.value);

      const currentDateString = `${dict.year}-${dict.month}-${dict.day}`;
      const currentHour = parseInt(dict.hour, 10);
      const currentMinute = parseInt(dict.minute, 10);
      const currentFullTime = new Date(`${currentDateString}T${dict.hour}:${dict.minute}:00`);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              const [hora, minuto] = prog.horaRecurrente.split(':').map(Number);
              if (currentHour === hora && currentMinute === minuto) {
                  if (prog.ultimoEnvio !== currentDateString) {
                      enviar = true;
                  }
              }
          } else {
              const fechaProg = new Date(prog.fechaHora);
              if (currentFullTime >= fechaProg && !prog.enviado) {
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

export default new MensajesProgramados();
