import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajes-programados.json';

class MensajesProgramados {
  constructor() {
    this.programados = [];
    this.cargarDatos();
    this.intervalo = setInterval(() => this.verificarMensajes(), 60000); // Revisa cada minuto
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        // Handle empty file case
        if (!data.trim()) {
            this.programados = [];
        } else {
            this.programados = JSON.parse(data);
        }
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error);
      this.programados = [];
    }
  }

  guardarDatos() {
    try {
      this.colaEscritura = (this.colaEscritura || Promise.resolve()).then(async () => {
         await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.programados, null, 2));
      });
    } catch (error) {
      log.error('Error guardando mensajes programados', error);
    }
  }

  _getNowZoned() {
      const now = new Date();
      let dateStr, timeStr;

      if (!ENV.horarios.timezone) {
         // Fallback if timezone missing
         const pad = (n) => n.toString().padStart(2, '0');
         dateStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
         timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
         return { now, dateStr, timeStr };
      }

      try {
         // en-CA gives YYYY-MM-DD
         dateStr = new Intl.DateTimeFormat('en-CA', {
            timeZone: ENV.horarios.timezone,
            year: 'numeric', month: '2-digit', day: '2-digit'
         }).format(now);

         const timeFormatter = new Intl.DateTimeFormat('en-US', {
            timeZone: ENV.horarios.timezone,
            hour: 'numeric', minute: 'numeric', hour12: false
         });
         let timeFormattedStr = timeFormatter.format(now);

         let [hours, minutes] = timeFormattedStr.split(':');
         if (hours === '24') hours = '00';
         timeStr = `${hours.padStart(2, '0')}:${minutes}`;

      } catch(e) {
          log.error('Error in _getNowZoned formatting', e);
          const pad = (n) => n.toString().padStart(2, '0');
          dateStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
          timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      }

      return { now, dateStr, timeStr };
  }

  async verificarMensajes() {
    if (!whatsappClient.estaConectado()) return;

    const { dateStr, timeStr } = this._getNowZoned();

    for (const prog of this.programados) {
      if (!prog.activo) continue;

      let debeEnviar = false;

      if (prog.recurrente && prog.horaRecurrente === timeStr) {
          debeEnviar = true;
      } else if (!prog.recurrente && prog.fechaHora) {
          const progDate = new Date(prog.fechaHora);

          let progDateStr, progTimeStr;
          try {
             progDateStr = new Intl.DateTimeFormat('en-CA', {
                timeZone: ENV.horarios.timezone,
                year: 'numeric', month: '2-digit', day: '2-digit'
             }).format(progDate);
             let progTimeFormattedStr = new Intl.DateTimeFormat('en-US', {
                timeZone: ENV.horarios.timezone,
                hour: 'numeric', minute: 'numeric', hour12: false
             }).format(progDate);
             let [h, m] = progTimeFormattedStr.split(':');
             if (h === '24') h = '00';
             progTimeStr = `${h.padStart(2, '0')}:${m}`;
          } catch(e) {
             const pad = (n) => n.toString().padStart(2, '0');
             progDateStr = `${progDate.getFullYear()}-${pad(progDate.getMonth()+1)}-${pad(progDate.getDate())}`;
             progTimeStr = `${pad(progDate.getHours())}:${pad(progDate.getMinutes())}`;
          }

          if (progDateStr === dateStr && progTimeStr === timeStr) {
              debeEnviar = true;
          }
      }

      if (debeEnviar) {
          await this.ejecutarEnvio(prog);
          if (!prog.recurrente) {
              prog.activo = false;
              this.guardarDatos();
          }
      }
    }
  }

  async ejecutarEnvio(prog) {
      log.info(`Ejecutando mensaje programado: ${prog.id}`);

      const chunk_size = 3;
      for (let i = 0; i < prog.destinos.length; i += chunk_size) {
          const chunk = prog.destinos.slice(i, i + chunk_size);

          await Promise.all(chunk.map(async (destino) => {
              try {
                  await whatsappClient.enviarMensaje(destino, prog.mensaje);
              } catch (e) {
                  log.error(`Error enviando mensaje programado a ${destino}`, e);
              }
          }));

          if (i + chunk_size < prog.destinos.length) {
              await new Promise(resolve => setTimeout(resolve, 1000));
          }
      }
  }
}

export default new MensajesProgramados();
