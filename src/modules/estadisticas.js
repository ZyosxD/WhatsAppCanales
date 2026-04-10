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
          fs.mkdirSync('data');
      }
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        if (data.trim()) {
            const saved = JSON.parse(data);
            this.datos = { ...this.datos, ...saved };
        }
      }
    } catch (error) {
      log.error('Error cargando estadísticas', error);
    }
  }

  guardarDatos() {
    try {
      this.colaEscritura = (this.colaEscritura || Promise.resolve()).then(async () => {
         await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.datos, null, 2));
      });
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

  _registrarHora() {
      const hora = new Date().getHours();
      this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
  }

  obtenerEstadisticas() {
      return this.datos;
  }
}

export default new Estadisticas();
