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
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }

      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(data);
        this.datos = { ...this.datos, ...json, sesionInicio: new Date().toISOString() };
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error);
    }
  }

  guardarDatos() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.datos, null, 2));
    } catch (error) {
      log.error('Error guardando estadísticas', error);
    }
  }

  _registrarHora() {
    const hora = new Date().getHours().toString();
    if (!this.datos.porHora[hora]) {
      this.datos.porHora[hora] = 0;
    }
    this.datos.porHora[hora]++;
  }

  registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;
    this._registrarHora();
    this.guardarDatos();
  }

  registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    this._registrarHora();
    this.guardarDatos();
  }

  registrarError() {
    this.datos.errores++;
    this.guardarDatos();
  }

  registrarReenvio(exitoso) {
    if (exitoso) {
      this.datos.reenviosExitosos++;
      this.datos.mensajesEnviados++;
    } else {
      this.datos.errores++;
    }
    this._registrarHora();
    this.guardarDatos();
  }
}

export default new Estadisticas();