import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';

const DATA_FILE = path.join(process.cwd(), 'data', 'programados.json');

class MensajesProgramados {
  constructor() {
    this.mensajes = [];
    this.timer = null;
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        this.mensajes = JSON.parse(raw);
      } else {
        this._guardarDatosSync();
      }
      this.iniciarTimer();
    } catch (error) {
      log.error('Error cargando programados.json', error);
    }
  }

  _guardarDatosSync() {
    try {
      if (!fs.existsSync(path.dirname(DATA_FILE))) {
        fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
    } catch (error) {
      log.error('Error guardando programados.json (sync)', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        if (!fs.existsSync(path.dirname(DATA_FILE))) {
          await fs.promises.mkdir(path.dirname(DATA_FILE), { recursive: true });
        }
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
      } catch (error) {
        log.error('Error guardando programados.json', error);
      }
    });
    return this.colaEscritura;
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      try {
          if (ENV.horarios.timezone) {
              const optionsDate = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
              const optionsTime = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };

              // en-CA gives YYYY-MM-DD
              dateStr = new Intl.DateTimeFormat('en-CA', optionsDate).format(now);
              let rawTime = new Intl.DateTimeFormat('en-US', optionsTime).format(now);
              // fix midnight
              if (rawTime.startsWith('24:')) {
                  rawTime = '00:' + rawTime.substring(3);
              }
              timeStr = rawTime;
          } else {
              dateStr = now.toISOString().split('T')[0];
              timeStr = now.toTimeString().substring(0, 5);
          }
      } catch (e) {
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.toTimeString().substring(0, 5);
      }

      return { now, dateStr, timeStr };
  }

  iniciarTimer() {
      if (this.timer) clearInterval(this.timer);

      // Check every minute
      this.timer = setInterval(async () => {
          const { dateStr, timeStr } = this._getNowZoned();
          const targetStr = `${dateStr}T${timeStr}`;

          for (const msg of this.mensajes) {
              if (!msg.activo) continue;

              let debeEnviar = false;

              if (msg.recurrente && msg.horaRecurrente === timeStr) {
                  debeEnviar = true;
              } else if (!msg.recurrente && msg.fechaHora.startsWith(targetStr)) {
                  debeEnviar = true;
                  msg.activo = false; // Disable after sending if not recurrent
              }

              if (debeEnviar) {
                  log.info(`Ejecutando mensaje programado: ${msg.id}`);
                  await this.ejecutarEnvio(msg);
              }
          }
          await this.guardarDatos();
      }, 60000);
  }

  async ejecutarEnvio(msgConfig) {
      if (!whatsappClient.estaConectado()) {
          log.warn(`No se puede enviar msj programado ${msgConfig.id}: WhatsApp no conectado.`);
          return;
      }

      // Chunk size 3
      const chunkSize = 3;
      for (let i = 0; i < msgConfig.destinos.length; i += chunkSize) {
          const chunk = msgConfig.destinos.slice(i, i + chunkSize);
          const promesas = chunk.map(id => whatsappClient.enviarMensaje(id, msgConfig.mensaje));
          await Promise.all(promesas);

          if (i + chunkSize < msgConfig.destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }
      log.success(`Mensaje programado ${msgConfig.id} enviado a ${msgConfig.destinos.length} destinos.`);
  }

  async agregarMensaje(config) {
      const nuevoMsg = {
          id: `prog_${Date.now()}`,
          mensaje: config.mensaje,
          destinos: config.destinos || [],
          fechaHora: config.fechaHora || null, // YYYY-MM-DDTHH:mm
          recurrente: config.recurrente || false,
          horaRecurrente: config.horaRecurrente || null, // HH:mm
          activo: true
      };

      this.mensajes.push(nuevoMsg);
      await this.guardarDatos();
      return nuevoMsg;
  }
}

export const mensajesProgramados = new MensajesProgramados();
