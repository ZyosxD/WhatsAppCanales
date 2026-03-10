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
    log.success(`Mensaje programado añadido: ${prog.id}`);
  }

  async eliminarProgramacion(id) {
    this.programaciones = this.programaciones.filter(p => p.id !== id);
    await this.guardarDatos();
    log.success(`Mensaje programado eliminado: ${id}`);
  }

  iniciarChecker() {
      // Check every minute
      cron.schedule('* * * * *', () => {
          this.verificarMensajes();
      });
      log.info('Sistema de mensajes programados iniciado');
  }

  async verificarMensajes() {
      const timezone = ENV.horarios.timezone || 'America/New_York';

      const formatterTime = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      });

      const formatterDate = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });

      const ahoraDateObj = new Date();
      const ahoraTimeStr = formatterTime.format(ahoraDateObj);
      const [ahoraH, ahoraM] = ahoraTimeStr.split(':').map(Number);

      const parts = formatterDate.formatToParts(ahoraDateObj);
      const y = parts.find(p => p.type === 'year').value;
      const m = parts.find(p => p.type === 'month').value;
      const d = parts.find(p => p.type === 'day').value;
      const currentDateString = `${y}-${m}-${d}`;

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              // Check time match (HH:mm)
              const [hora, minuto] = prog.horaRecurrente.split(':').map(Number);
              if (ahoraH === hora && ahoraM === minuto) {
                  if (prog.ultimoEnvio !== currentDateString) {
                    enviar = true;
                  }
              }
          } else {
              // Specific date/time
              const fechaProg = new Date(prog.fechaHora);
              if (ahoraDateObj >= fechaProg && !prog.enviado) {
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

      const chunk_size = 3;
      for (let i = 0; i < prog.destinos.length; i += chunk_size) {
          const chunk = prog.destinos.slice(i, i + chunk_size);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));
          await new Promise(r => setTimeout(r, 1000));
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
      }

      await this.guardarDatos();
  }
}

export default new MensajesProgramados();
