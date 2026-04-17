import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';

class MensajesProgramados {
  constructor() {
    this.dataFile = path.resolve('data/programados.json');
    this.mensajes = [];
    this.tareas = new Map();
    this.colaEscritura = Promise.resolve();
    this.cargarMensajes();
  }

  cargarMensajes() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        this.mensajes = JSON.parse(fileContent);
      }
    } catch (error) {
      log.error('Error cargando mensajes programados:', error.message);
    }
  }

  async guardarMensajes() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
        await fs.promises.writeFile(this.dataFile, JSON.stringify(this.mensajes, null, 2), 'utf-8');
      } catch (error) {
        log.error('Error al guardar mensajes programados:', error.message);
      }
    });
    return this.colaEscritura;
  }

  iniciarTodos(whatsappClient) {
    this.whatsappClient = whatsappClient;
    this.mensajes.forEach(msg => {
      if (msg.activo) {
        this._programarTarea(msg);
      }
    });
    // Interval loop to catch one-time messages
    setInterval(() => this.verificarPendientes(), 60000);
  }

  _programarTarea(msg) {
    if (msg.recurrente && msg.horaRecurrente) {
      const [hour, minute] = msg.horaRecurrente.split(':');
      const cronStr = `${minute} ${hour} * * *`;
      const task = cron.schedule(cronStr, () => {
        this.ejecutarEnvio(msg);
      }, {
        timezone: ENV.horarios.timezone
      });
      this.tareas.set(msg.id, task);
      log.debug(`[Programados] Tarea recurrente programada: ${msg.id} a las ${msg.horaRecurrente}`);
    }
  }

  _getNowZoned() {
    const now = new Date();
    try {
      const dateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: ENV.horarios.timezone,
        year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(now);

      let timeStr = new Intl.DateTimeFormat('en-US', {
        timeZone: ENV.horarios.timezone,
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(now);

      // Handle 24:xx mapping to 00:xx to avoid crashes
      if (timeStr.startsWith('24:')) {
        timeStr = '00:' + timeStr.substring(3);
      }
      return { now, dateStr, timeStr };
    } catch (err) {
      log.error(`Timezone error, using fallback. ${err.message}`);
      // fallback if timezone missing/empty
      return {
        now,
        dateStr: now.toISOString().split('T')[0],
        timeStr: now.toISOString().split('T')[1].substring(0, 5)
      };
    }
  }

  async verificarPendientes() {
    const { dateStr, timeStr } = this._getNowZoned();

    for (let msg of this.mensajes) {
      if (msg.activo && !msg.recurrente && msg.fechaHora) {
        // e.g. "2025-02-10T09:00:00.000Z"
        const msgDateObj = new Date(msg.fechaHora);
        const msgDateStr = msgDateObj.toISOString().split('T')[0];
        const msgTimeStr = msgDateObj.toISOString().split('T')[1].substring(0, 5);

        // Simple check if it should run now
        if (msgDateStr === dateStr && msgTimeStr === timeStr) {
          await this.ejecutarEnvio(msg);
          msg.activo = false; // Disable after sending one-time
          await this.guardarMensajes();
        }
      }
    }
  }

  async ejecutarEnvio(msg) {
    log.info(`[Programados] Ejecutando envío: ${msg.id}`);
    if (!this.whatsappClient || !this.whatsappClient.estaConectado()) {
      log.warn(`[Programados] WhatsApp desconectado, omitiendo ${msg.id}`);
      return;
    }

    const destinos = msg.destinos || [];
    const chunkSize = 3;

    for (let i = 0; i < destinos.length; i += chunkSize) {
      const chunk = destinos.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map(async (destino) => {
          try {
            await this.whatsappClient.enviarMensaje(destino, msg.mensaje);
            log.success(`[Programados] Enviado a ${destino}`);
          } catch (err) {
            log.error(`[Programados] Error enviando a ${destino}`, err.message);
          }
        })
      );
      // Delay between chunks to avoid spam
      if (i + chunkSize < destinos.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }
  }

  // Métodos para el menú
  async agregarMensaje(msgObj) {
    this.mensajes.push(msgObj);
    if (msgObj.activo) {
      this._programarTarea(msgObj);
    }
    await this.guardarMensajes();
  }

  async eliminarMensaje(id) {
    this.mensajes = this.mensajes.filter(m => m.id !== id);
    if (this.tareas.has(id)) {
      this.tareas.get(id).stop();
      this.tareas.delete(id);
    }
    await this.guardarMensajes();
  }
}

export const mensajesProgramados = new MensajesProgramados();
