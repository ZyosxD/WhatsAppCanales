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

  async verificarMensajes() {
      const timezone = ENV.horarios.timezone;
      const dateOpts = { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
      const timeOpts = { timeZone: timezone, hour: 'numeric', minute: 'numeric', hour12: false };

      const dateStr = new Intl.DateTimeFormat('en-CA', dateOpts).format(new Date()); // YYYY-MM-DD
      let timeStr = new Intl.DateTimeFormat('en-US', timeOpts).format(new Date());
      if (timeStr.startsWith('24:')) {
          timeStr = timeStr.replace('24:', '00:');
      }

      const [currentHour, currentMin] = timeStr.split(':').map(Number);
      const currentDate = new Date();

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              const [hora, minuto] = prog.horaRecurrente.split(':').map(Number);
              if (currentHour === hora && currentMin === minuto) {
                  if (prog.ultimoEnvio !== dateStr) {
                      enviar = true;
                      prog.ultimoEnvio = dateStr;
                  }
              }
          } else {
              const fechaProg = new Date(prog.fechaHora);
              if (currentDate >= fechaProg && !prog.enviado) {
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
      }
      this.guardarDatos();
  }
}

export default new MensajesProgramados();
