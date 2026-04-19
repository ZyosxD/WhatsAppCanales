import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';

const DATA_FILE = 'data/estadisticas.json';

export class Estadisticas {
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

    // Ensure data directory exists
    const dataDir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const saved = JSON.parse(data);
        this.datos = {
            ...this.datos,
            ...saved,
            alertas: { ...this.datos.alertas, ...(saved.alertas || {}) }
        };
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
    this._registrarHora();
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

  _registrarHora() {
      const hora = new Date().getHours();
      this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
  }

  obtenerEstadisticas() {
      return this.datos;
  }
}

export const estadisticas = new Estadisticas();
