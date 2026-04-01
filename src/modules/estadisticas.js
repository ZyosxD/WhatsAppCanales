import fs from 'fs';
import log from '../utils/logger.js';

const DATA_FILE = 'data/estadisticas.json';

class Estadisticas {
  constructor() {
    this.datos = {
      mensajesRecibidos: 0,
      mensajesEnviados: 0,
      errores: 0,
      reenviosExitosos: 0,
      porHora: {},
      sesionInicio: new Date().toISOString()
    };
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const saved = JSON.parse(data);
        this.datos = { ...this.datos, ...saved };
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.datos, null, 2));
      } catch (error) {
        log.error('Error guardando estadísticas', error);
      }
    }).catch(error => {
      log.error('Error en cola de escritura de estadísticas', error);
    });
    return this.colaEscritura;
  }

  async registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;
    this._registrarHora();
    await this.guardarDatos();
  }

  async registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    await this.guardarDatos();
  }

  async registrarError() {
    this.datos.errores++;
    await this.guardarDatos();
  }

  async registrarReenvio(exito) {
      if (exito) {
          this.datos.reenviosExitosos++;
          this.datos.mensajesEnviados++;
      } else {
          this.datos.errores++;
      }
      await this.guardarDatos();
  }

  _registrarHora() {
      const hora = new Date().getHours();
      this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
  }

  obtenerEstadisticas() {
      return this.datos;
  }
}

export default new Estadisticas();
