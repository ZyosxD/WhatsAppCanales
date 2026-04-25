import fs from 'fs';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';

const DATA_FILE = 'data/mensajes-programados.json';

class MensajesProgramados {
  constructor() {
    this.mensajes = [];
    this.intervalId = null;
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.mensajes = JSON.parse(data);
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
      } catch (error) {
        log.error('Error guardando mensajes programados', error);
      }
    });
    return this.colaEscritura;
  }

  iniciar() {
    if (this.intervalId) clearInterval(this.intervalId);

    // Revisar cada minuto
    this.intervalId = setInterval(() => this.revisarMensajes(), 60000);
    log.info('Sistema de mensajes programados iniciado');
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      try {
          const tz = ENV.horarios.timezone || 'UTC';
          dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
          const timeParts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit' }).formatToParts(now);

          let h = timeParts.find(p => p.type === 'hour').value;
          const m = timeParts.find(p => p.type === 'minute').value;
          if (h === '24') h = '00';
          timeStr = `${h}:${m}`;
      } catch (e) {
          // Fallback if timezone config fails
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.toISOString().split('T')[1].substring(0, 5);
      }

      return { now, dateStr, timeStr };
  }

  async revisarMensajes() {
    if (!whatsappClient.estaConectado()) return;

    const { now, dateStr, timeStr } = this._getNowZoned();

    for (const msg of this.mensajes) {
      if (!msg.activo) continue;

      let debeEnviar = false;

      if (msg.recurrente && msg.horaRecurrente === timeStr) {
          // Verify it wasn't sent today already
          const lastSent = msg.ultimoEnvio ? msg.ultimoEnvio.split('T')[0] : null;
          if (lastSent !== dateStr) {
              debeEnviar = true;
          }
      } else if (!msg.recurrente && msg.fechaHora) {
          const msgDate = new Date(msg.fechaHora);
          if (now >= msgDate && !msg.enviado) {
              debeEnviar = true;
          }
      }

      if (debeEnviar) {
         await this.ejecutarEnvio(msg);
      }
    }
  }

  async ejecutarEnvio(msg) {
      log.info(`Enviando mensaje programado: ${msg.id}`);

      // Send in chunks of 3
      const chunkSize = 3;
      for (let i = 0; i < msg.destinos.length; i += chunkSize) {
          const chunk = msg.destinos.slice(i, i + chunkSize);
          await Promise.all(chunk.map(async destino => {
              await whatsappClient.enviarMensaje(destino, msg.mensaje);
          }));
          if (i + chunkSize < msg.destinos.length) {
              await new Promise(resolve => setTimeout(resolve, 1000));
          }
      }

      // Actualizar estado
      msg.ultimoEnvio = new Date().toISOString();
      if (!msg.recurrente) {
          msg.enviado = true;
          msg.activo = false;
      }

      await this.guardarDatos();
  }

  async agregarMensaje(data) {
      const msg = {
          id: `prog_${Date.now()}`,
          ...data,
          activo: true
      };
      this.mensajes.push(msg);
      await this.guardarDatos();
      return msg.id;
  }
}

const mensajesProgramados = new MensajesProgramados();
mensajesProgramados.iniciar();
export default mensajesProgramados;
