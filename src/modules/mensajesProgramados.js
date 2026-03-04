import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { log } from '../utils/logger.js';
import { whatsappClient } from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import { estadisticas } from './estadisticas.js';

class MensajesProgramados {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'programados.json');
    this.programaciones = this.cargarDatos();
    this.tareasCron = new Map();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando mensajes programados', error);
    }
    return [];
  }

  async guardarDatos() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      await fs.promises.writeFile(this.filePath, JSON.stringify(this.programaciones, null, 2));
    } catch (error) {
      log.error('Error guardando mensajes programados', error);
    }
  }

  iniciarCron() {
    // Revisar cada minuto
    cron.schedule('* * * * *', async () => {
      await this.verificarYEjecutar();
    }, {
      scheduled: true,
      timezone: ENV.horarios.timezone
    });
    log.info('Servicio de mensajes programados iniciado');
  }

  async verificarYEjecutar() {
    if (!whatsappClient.estaConectado()) return;

    const ahora = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: ENV.horarios.timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
      hour12: false
    });

    // Obtenemos la fecha local en la zona horaria
    const partes = formatter.formatToParts(ahora);
    const dateObj = {};
    partes.forEach(p => dateObj[p.type] = p.value);

    const horaLocal = `${dateObj.hour}:${dateObj.minute}`;
    const fechaLocal = `${dateObj.year}-${dateObj.month}-${dateObj.day}`;

    for (let i = 0; i < this.programaciones.length; i++) {
      const prog = this.programaciones[i];
      if (!prog.activo) continue;

      let debeEjecutar = false;

      if (prog.recurrente) {
        if (prog.horaRecurrente === horaLocal && prog.ultimoEnvio !== fechaLocal) {
          debeEjecutar = true;
          prog.ultimoEnvio = fechaLocal;
        }
      } else {
        const fechaProg = new Date(prog.fechaHora);
        if (fechaProg <= ahora && !prog.ejecutado) {
          debeEjecutar = true;
          prog.ejecutado = true;
          prog.activo = false;
        }
      }

      if (debeEjecutar) {
        log.info(`Ejecutando mensaje programado: ${prog.id}`);
        await this.ejecutarEnvio(prog);
        await this.guardarDatos();
      }
    }
  }

  async ejecutarEnvio(prog) {
    const destinos = prog.destinos;
    let enviados = 0;

    // Chunking destinations (chunk size 3) for optimized execution
    const CHUNK_SIZE = 3;
    for (let i = 0; i < destinos.length; i += CHUNK_SIZE) {
      const chunk = destinos.slice(i, i + CHUNK_SIZE);

      const promises = chunk.map(async (destino) => {
        try {
          await whatsappClient.enviarMensaje(destino, prog.mensaje);
          estadisticas.registrarMensajeEnviado();
          return true;
        } catch (error) {
          log.error(`Error enviando programado a ${destino}`, error);
          estadisticas.registrarError();
          return false;
        }
      });

      const results = await Promise.all(promises);
      enviados += results.filter(r => r).length;

      if (i + CHUNK_SIZE < destinos.length) {
        // 1000ms delay between batches
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    log.success(`Mensaje programado ${prog.id} enviado a ${enviados}/${destinos.length} destinos.`);
  }

  agregarProgramacion(prog) {
    this.programaciones.push(prog);
    this.guardarDatos();
    return prog.id;
  }

  eliminarProgramacion(id) {
    const inicial = this.programaciones.length;
    this.programaciones = this.programaciones.filter(p => p.id !== id);
    if (this.programaciones.length !== inicial) {
      this.guardarDatos();
      return true;
    }
    return false;
  }
}

export const mensajesProgramados = new MensajesProgramados();
