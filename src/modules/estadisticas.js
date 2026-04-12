import fs from 'fs/promises';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';

class Estadisticas {
  constructor() {
    this.dataFile = 'data/estadisticas.json';
    this.datos = {
      mensajesRecibidos: 0,
      mensajesEnviados: 0,
      errores: 0,
      reenviosExitosos: 0,
      porHora: {},
      sesionInicio: new Date().toISOString()
    };
    this.colaEscritura = Promise.resolve();
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      const parsed = JSON.parse(data);
      this.datos = { ...this.datos, ...parsed };
      if (!this.datos.sesionInicio) {
        this.datos.sesionInicio = new Date().toISOString();
      }
      await this.guardar();
    } catch (error) {
      if (error.code === 'ENOENT') {
        await this.guardar();
      } else {
        log.error('Error inicializando estadísticas', error);
      }
    }
  }

  async guardar() {
    this.colaEscritura = this.colaEscritura.then(() =>
      fs.writeFile(this.dataFile, JSON.stringify(this.datos, null, 2), 'utf8')
    ).catch(err => log.error('Error guardando estadísticas', err));
    return this.colaEscritura;
  }

  async registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;

    // Configurar timezone de formatter
    const opts = { hour: 'numeric', hourCycle: 'h23' };
    if (ENV.horarios.timezone) {
        opts.timeZone = ENV.horarios.timezone;
    }
    const formatter = new Intl.DateTimeFormat('en-US', opts);
    let hora = formatter.format(new Date());
    if (hora === '24') hora = '00';

    this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
    await this.guardar();
  }

  async registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    await this.guardar();
  }

  async registrarReenvio(exito = true) {
    if (exito) {
      this.datos.reenviosExitosos++;
      this.datos.mensajesEnviados++;
    } else {
      this.datos.errores++;
    }
    await this.guardar();
  }

  async registrarError() {
    this.datos.errores++;
    await this.guardar();
  }
}

export const estadisticas = new Estadisticas();
