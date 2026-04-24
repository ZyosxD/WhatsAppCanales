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
      if (fs.existsSync(DATA_FILE)) {
        const fileData = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(fileData);
        // We might want to keep the current session start
        this.datos = { ...this.datos, ...parsed, sesionInicio: this.datos.sesionInicio };
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error);
    }
  }

  guardarDatos() {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.datos, null, 2));
    } catch (error) {
      log.error('Error guardando estadísticas', error);
    }
  }

  registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;
    this._registrarActividadPorHora();
    this.guardarDatos();
  }

  registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    this.guardarDatos();
  }

  registrarReenvio(exito) {
    if (exito) {
      this.datos.reenviosExitosos++;
    } else {
      this.datos.errores++;
    }
    this.guardarDatos();
  }

  _registrarActividadPorHora() {
    const hora = new Date().getHours().toString();
    if (!this.datos.porHora[hora]) {
      this.datos.porHora[hora] = 0;
    }
    this.datos.porHora[hora]++;
  }

  obtenerResumen() {
    return { ...this.datos };
  }
}

export default new Estadisticas();
