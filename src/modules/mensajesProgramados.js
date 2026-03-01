import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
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

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  obtenerFechaHoraLocal() {
      const opciones = {
          timeZone: ENV.horarios.timezone,
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false
      };

      const formatter = new Intl.DateTimeFormat('en-CA', opciones); // YYYY-MM-DD, HH:mm:ss format
      const parts = formatter.formatToParts(new Date());
      const dateMap = {};
      parts.forEach(({ type, value }) => { dateMap[type] = value; });

      const localString = `${dateMap.year}-${dateMap.month}-${dateMap.day}T${dateMap.hour}:${dateMap.minute}:${dateMap.second}`;
      const localDate = new Date(localString);
      return { localDate, dateString: `${dateMap.year}-${dateMap.month}-${dateMap.day}` };
  }

  async verificarMensajes() {
      const { localDate: ahora, dateString: hoyStr } = this.obtenerFechaHoraLocal();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (ahora.getHours() === parseInt(hora) && ahora.getMinutes() === parseInt(minuto)) {
                  if (prog.ultimoEnvio !== hoyStr) {
                      enviar = true;
                  }
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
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

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
      } else {
          prog.ultimoEnvio = hoyStr;
      }
      await this.guardarDatos();
  }

  async agregarProgramacion(prog) {
      this.programaciones.push(prog);
      await this.guardarDatos();
  }

  async eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      await this.guardarDatos();
  }
}

export default new MensajesProgramados();
