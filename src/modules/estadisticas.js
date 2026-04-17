import fs from 'fs';
import path from 'path';

class Estadisticas {
  constructor() {
    this.dataFile = path.resolve('data/estadisticas.json');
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
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        const parsed = JSON.parse(fileContent);
        this.datos = { ...this.datos, ...parsed };
        // Reset session start time for current run if desired, but memory mentions uptime is relative to session start time.
        this.datos.sesionInicio = new Date().toISOString();
      }
    } catch (error) {
      // Ignorar error y usar defaults
    }
    this.guardarDatos();
  }

  guardarDatos() {
    try {
      fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
      fs.writeFileSync(this.dataFile, JSON.stringify(this.datos, null, 2), 'utf-8');
    } catch (error) {
      console.error('Error al guardar estadísticas:', error);
    }
  }

  registrarMensajeRecibido() {
    this.datos.mensajesRecibidos++;
    this._registrarPorHora();
    this.guardarDatos();
  }

  registrarMensajeEnviado() {
    this.datos.mensajesEnviados++;
    this._registrarPorHora();
    this.guardarDatos();
  }

  registrarError() {
    this.datos.errores++;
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

  _registrarPorHora() {
    const hora = new Date().getHours().toString();
    this.datos.porHora[hora] = (this.datos.porHora[hora] || 0) + 1;
  }

  obtenerEstadisticas() {
    return this.datos;
  }
}

export const estadisticas = new Estadisticas();
