import fs from 'fs';
import path from 'path';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/mensajes-programados.json';

class MensajesProgramados {
  constructor() {
    this.mensajes = [];
    this.colaEscritura = Promise.resolve();
    this.intervalId = null;

    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.cargarDatos();
    this.iniciarLoop();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.mensajes = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error.message);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
        try {
            await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
        } catch (error) {
            log.error('Error guardando mensajes programados', error.message);
        }
    });
    return this.colaEscritura;
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      if (ENV.horarios.timezone) {
          try {
              dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: ENV.horarios.timezone }).format(now); // YYYY-MM-DD
              timeStr = new Intl.DateTimeFormat('en-US', { timeZone: ENV.horarios.timezone, hour: 'numeric', minute: 'numeric', hour12: false }).format(now);
              // Handle midnight parsing 24 -> 00
              let [h, m] = timeStr.split(':');
              if (h === '24') h = '00';
              timeStr = `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
          } catch(e) {
             log.error('Timezone parse error, falling back to local time', e.message);
          }
      }

      if (!dateStr || !timeStr) {
          dateStr = now.toISOString().split('T')[0];
          timeStr = now.toTimeString().substring(0, 5);
      }

      return { now, dateStr, timeStr };
  }

  iniciarLoop() {
      this.intervalId = setInterval(() => this.verificarMensajes(), 60000); // Check every minute
  }

  async verificarMensajes() {
      if (!whatsappClient.estaConectado()) return;

      const { dateStr, timeStr } = this._getNowZoned();
      let modificado = false;

      for (const msg of this.mensajes) {
          if (!msg.activo) continue;

          let debeEnviar = false;

          if (msg.recurrente && msg.horaRecurrente === timeStr) {
              // Ensure we only send once per day (checking a custom lastSent field we can add)
              if (msg.lastSent !== dateStr) {
                  debeEnviar = true;
                  msg.lastSent = dateStr;
                  modificado = true;
              }
          } else if (!msg.recurrente && msg.fechaHora) {
              const msgDate = new Date(msg.fechaHora);
              const msgDateStr = msgDate.toISOString().split('T')[0];
              const msgTimeStr = msgDate.toISOString().substring(11, 16);

              // We compare UTC naive to avoid timezone hell, but memory states we use Intl.DateTimeFormat
              if (dateStr === msgDateStr && timeStr === msgTimeStr) {
                  debeEnviar = true;
                  msg.activo = false; // Disable after sending once
                  modificado = true;
              }
          }

          if (debeEnviar) {
              this.ejecutarEnvio(msg).catch(e => log.error('Error in scheduled dispatch', e.message));
          }
      }

      if (modificado) {
          await this.guardarDatos();
      }
  }

  async ejecutarEnvio(progMsg) {
      log.info(`Ejecutando mensaje programado: ${progMsg.id}`);

      const chunk = 3;
      for (let i = 0; i < progMsg.destinos.length; i += chunk) {
          const batch = progMsg.destinos.slice(i, i + chunk);

          await Promise.all(batch.map(destino =>
              whatsappClient.enviarMensaje(destino, progMsg.mensaje)
          ));

          if (i + chunk < progMsg.destinos.length) {
              await new Promise(r => setTimeout(r, 1000));
          }
      }
      log.success(`Mensaje programado ${progMsg.id} completado.`);
  }

  obtenerMensajes() {
      return this.mensajes;
  }
}

export default new MensajesProgramados();
