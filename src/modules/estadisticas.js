import fs from 'fs';
import path from 'path';

class Estadisticas {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'estadisticas.json');
    this.data = this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      console.error('Error cargando estadísticas', error);
    }

    return {
      mensajesRecibidos: 0,
      mensajesEnviados: 0,
      errores: 0,
      reenviosExitosos: 0,
      porHora: {},
      sesionInicio: new Date().toISOString()
    };
  }

  guardarDatos() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    } catch (error) {
      console.error('Error guardando estadísticas', error);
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

  registrarReenvio() {
    this.data.reenviosExitosos++;
    this.data.mensajesEnviados++;
    this._registrarHora();
    this.guardarDatos();
  }

  registrarAlerta(tipo) {
    if (!this.data.alertas) this.data.alertas = {};
    if (!this.data.alertas[tipo]) this.data.alertas[tipo] = 0;
    this.data.alertas[tipo]++;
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

export const estadisticas = new Estadisticas();
