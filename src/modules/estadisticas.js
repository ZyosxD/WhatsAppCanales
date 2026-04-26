import fs from 'fs';
import path from 'path';

const STATS_FILE = path.join(process.cwd(), 'data', 'estadisticas.json');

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
      if (fs.existsSync(STATS_FILE)) {
        const raw = fs.readFileSync(STATS_FILE, 'utf8');
        const parseados = JSON.parse(raw);
        this.datos = { ...this.datos, ...parseados };
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      console.error('Error cargando estadísticas:', error.message);
    }
  }

  guardarDatos() {
    try {
      if (!fs.existsSync(path.dirname(STATS_FILE))) {
        fs.mkdirSync(path.dirname(STATS_FILE), { recursive: true });
      }
      fs.writeFileSync(STATS_FILE, JSON.stringify(this.datos, null, 2));
    } catch (error) {
      console.error('Error guardando estadísticas:', error.message);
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

  registrarReenvio(exitoso = true) {
    if (exitoso) {
      this.datos.reenviosExitosos++;
    } else {
      this.datos.errores++;
    }
    this.guardarDatos();
  }

  _registrarHora() {
    const hora = new Date().getHours();
    this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
  }

  obtenerResumen() {
    return { ...this.datos };
  }
}

export const estadisticas = new Estadisticas();
