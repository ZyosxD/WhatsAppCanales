import fs from 'fs';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajesProgramados.json';

class MensajesProgramados {
  constructor() {
    this.mensajes = [];
    this.cargarDatos();
    this.iniciarTimer();
  }

  cargarDatos() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.mensajes = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error);
    }
  }

  guardarDatos() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
    } catch (error) {
      log.error('Error guardando mensajes programados', error);
    }
  }

  _getNowZoned() {
      try {
          const tz = ENV.horarios.timezone || 'UTC';
          const optsDate = { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' };
          const optsTime = { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false };
          const dateStrParts = new Intl.DateTimeFormat('en-CA', optsDate).formatToParts(new Date());
          const timeStrParts = new Intl.DateTimeFormat('en-GB', optsTime).formatToParts(new Date());

          let year, month, day;
          for(const p of dateStrParts) {
              if (p.type === 'year') year = p.value;
              if (p.type === 'month') month = p.value;
              if (p.type === 'day') day = p.value;
          }

          let hour, minute;
          for(const p of timeStrParts) {
              if (p.type === 'hour') hour = p.value;
              if (p.type === 'minute') minute = p.value;
          }
          if (hour === '24') hour = '00';

          return {
              now: new Date(),
              dateStr: `${year}-${month}-${day}`,
              timeStr: `${hour}:${minute}`
          };

      } catch (err) {
          log.error('Error parsing timezone', err);
          const n = new Date();
          return {
             now: n,
             dateStr: n.toISOString().split('T')[0],
             timeStr: n.toISOString().split('T')[1].substring(0, 5)
          };
      }
  }

  iniciarTimer() {
    // Check every minute
    setInterval(async () => {
      if (!whatsappClient.estaConectado()) return;

      const zonedInfo = this._getNowZoned();
      const nowMs = zonedInfo.now.getTime();

      for (let i = 0; i < this.mensajes.length; i++) {
        const prog = this.mensajes[i];
        if (!prog.activo) continue;

        let debeEnviar = false;

        if (prog.recurrente) {
          if (prog.horaRecurrente === zonedInfo.timeStr && prog.ultimoEnvio !== zonedInfo.dateStr) {
            debeEnviar = true;
          }
        } else {
          const tProg = new Date(prog.fechaHora).getTime();
          if (nowMs >= tProg && !prog.enviado) {
            debeEnviar = true;
          }
        }

        if (debeEnviar) {
          log.info(`Enviando mensaje programado: ${prog.id}`);
          let allOk = true;
          for (const dest of prog.destinos) {
             const ok = await whatsappClient.enviarMensaje(dest, prog.mensaje);
             if (!ok) allOk = false;
          }

          if (prog.recurrente) {
             prog.ultimoEnvio = zonedInfo.dateStr;
          } else {
             prog.enviado = true;
             prog.activo = false;
          }
          this.guardarDatos();
        }
      }
    }, 60000);
  }

  agregarProgramado(mensaje, destinos, fechaHora, recurrente = false, horaRecurrente = null) {
      const prog = {
          id: `prog_${Date.now()}`,
          mensaje,
          destinos,
          fechaHora,
          recurrente,
          horaRecurrente,
          activo: true,
          enviado: false
      };
      this.mensajes.push(prog);
      this.guardarDatos();
      return prog;
  }
}

export default new MensajesProgramados();