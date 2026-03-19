import fs from 'fs';
import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { atomicWriteFileSync } from '../utils/fileUtils.js';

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

  agregarProgramacion(prog) {
      this.programaciones.push(prog);
      this.guardarDatos();
  }

  eliminarProgramacion(id) {
      this.programaciones = this.programaciones.filter(p => p.id !== id);
      this.guardarDatos();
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
      const timeOpts = { timeZone: timezone, hour: '2-digit', minute: '2-digit', hour12: false };

      const ahora = new Date();
      const currentYYYYMMDD = new Intl.DateTimeFormat('en-CA', dateOpts).format(ahora);
      const currentHHMM = new Intl.DateTimeFormat('en-US', timeOpts).format(ahora);
      let [currentHour, currentMinute] = currentHHMM.split(':');
      if (currentHour === '24') currentHour = '00';

      for (const prog of this.programaciones) {
          if (!prog.activo) continue;

          let enviar = false;

          if (prog.recurrente) {
              const [hora, minuto] = prog.horaRecurrente.split(':');
              if (currentHour === hora.padStart(2, '0') && currentMinute === minuto.padStart(2, '0')) {
                  if (prog.ultimoEnvio !== currentYYYYMMDD) {
                      enviar = true;
                  }
              }
          } else {
              const fechaProg = new Date(prog.fechaHora);
              if (ahora >= fechaProg && !prog.enviado) {
                  enviar = true;
              }
          }

          if (enviar) {
              if (prog.recurrente) {
                  prog.ultimoEnvio = currentYYYYMMDD;
                  this.guardarDatos();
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
          this.guardarDatos();
      }
  }
}

export default new MensajesProgramados();
