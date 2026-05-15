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
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(data);

        // Reset if it's a new day (simple check based on sesionInicio logic)
        const lastSessionDate = new Date(json.sesionInicio).toDateString();
        const currentDate = new Date().toDateString();

        if (lastSessionDate === currentDate) {
            this.datos = { ...this.datos, ...json };
        } else {
             // Keep new session date, but start fresh otherwise
             this.guardarDatos();
        }
      } else {
          if (!fs.existsSync('data')) {
              fs.mkdirSync('data', { recursive: true });
          }
          this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando estadisticas', error);
    }
  }

  guardarDatos() {
      try {
          fs.writeFileSync(DATA_FILE, JSON.stringify(this.datos, null, 2));
      } catch (error) {
          log.error('Error guardando estadisticas', error);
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
}

export default new Estadisticas();