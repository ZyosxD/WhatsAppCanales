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
      const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23'
      });

      const ahora = new Date();
      const parts = formatter.formatToParts(ahora);
      const tzInfo = {};
      parts.forEach(p => tzInfo[p.type] = p.value);

      const tzDate = `${tzInfo.year}-${tzInfo.month}-${tzInfo.day}`;
      const tzHour = parseInt(tzInfo.hour);
      const tzMinute = parseInt(tzInfo.minute);

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (tzHour === parseInt(hora) && tzMinute === parseInt(minuto) && prog.ultimoEnvio !== tzDate) {
                  enviar = true;
                  prog.ultimoEnvio = tzDate;
              }
          } else {
              const fechaProg = new Date(prog.fechaHora);
              if (ahora >= fechaProg && !prog.enviado) {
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

      const destinos = [...prog.destinos];
      const chunkSize = 3;

      for (let i = 0; i < destinos.length; i += chunkSize) {
          const chunk = destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(destino => whatsappClient.enviarMensaje(destino, prog.mensaje)));
          await new Promise(r => setTimeout(r, 1000));
      }

      if (!prog.recurrente) {
          prog.enviado = true;
          prog.activo = false;
      }
      this.guardarDatos();
  }
}

export default new MensajesProgramados();
