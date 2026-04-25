import fs from 'fs';
import log from '../utils/logger.js';

const DATA_FILE = 'data/estadisticas.json';

class Estadisticas {
  constructor() {
    this.data = {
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
      if (fs.existsSync(DATA_FILE)) {
        const fileData = fs.readFileSync(DATA_FILE, 'utf8');
        // Merge so we don't lose current session start
        const parsed = JSON.parse(fileData);
        this.data = { ...parsed, sesionInicio: this.data.sesionInicio };
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error);
    }
  }

  guardarDatos() {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2));
    } catch (error) {
      log.error('Error guardando estadísticas', error);
    }
  }

  registrarMensajeRecibido() {
    this.data.mensajesRecibidos++;
    this._registrarHora();
    this.guardarDatos();
  }

  registrarMensajeEnviado() {
    this.data.mensajesEnviados++;
    this._registrarHora();
    this.guardarDatos();
  }

  registrarError() {
    this.data.errores++;
    this.guardarDatos();
  }

  registrarReenvio(exito) {
    if (exito) {
        this.data.reenviosExitosos++;
        this.data.mensajesEnviados++;
    } else {
        this.data.errores++;
    }
    this._registrarHora();
    this.guardarDatos();
  }

  _registrarHora() {
    const hora = new Date().getHours().toString();
    if (!this.data.porHora[hora]) {
        this.data.porHora[hora] = 0;
    }
    this.data.porHora[hora]++;
  }

  obtenerResumen() {
      return this.data;
  }
}

export default new Estadisticas();
