import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';

const DATA_FILE = 'data/estadisticas.json';

class Estadisticas {
  constructor() {
    this.datos = {
      mensajesRecibidos: 0,
      mensajesEnviados: 0,
      errores: 0,
      reenviosExitosos: 0,
      alertas: {
          urgente: 0,
          importante: 0,
          oportunidad: 0
      },
      porHora: {},
      sesionInicio: new Date().toISOString()
    };

    // Create data dir if it doesn't exist
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const fileData = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(fileData);
        // We might want to reset session stats on load, or keep cumulative.
        // For uptime, we use the saved sessionInicio or set a new one.
        this.datos = { ...this.datos, ...json };
        this.datos.sesionInicio = new Date().toISOString(); // Reset uptime on startup
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error.message);
    }
  }

  guardarDatos() {
    try {
      // Memory states estadisticas.js currently uses synchronous fs.writeFileSync
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.datos, null, 2));
    } catch (error) {
      log.error('Error guardando estadísticas', error.message);
    }
  }

  registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;
    this._registrarActividadHora();
    this.guardarDatos();
  }

  registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    this.guardarDatos();
  }

  registrarError() {
    this.datos.errores++;
    this.guardarDatos();
  }

  registrarReenvio(exito) {
    if (exito) {
      this.datos.reenviosExitosos++;
      this.datos.mensajesEnviados++;
    } else {
      this.datos.errores++;
    }
    this.guardarDatos();
  }

  registrarAlerta(tipo) {
      if (this.datos.alertas[tipo] !== undefined) {
          this.datos.alertas[tipo]++;
          this.guardarDatos();
      }
  }

  _registrarActividadHora() {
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
