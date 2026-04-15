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
      alertasUrgentes: 0,
      alertasOportunidad: 0,
      alertasImportantes: 0,
      porHora: {},
      sesionInicio: new Date().toISOString()
    };
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const saved = JSON.parse(data);
        this.datos = { ...this.datos, ...saved };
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
      if (tipo === 'urgente') this.datos.alertasUrgentes = (this.datos.alertasUrgentes || 0) + 1;
      else if (tipo === 'oportunidad') this.datos.alertasOportunidad = (this.datos.alertasOportunidad || 0) + 1;
      else if (tipo === 'importante') this.datos.alertasImportantes = (this.datos.alertasImportantes || 0) + 1;
      this.guardarDatos();
  }

  obtenerTiempoActividad() {
      const inicio = new Date(this.datos.sesionInicio);
      const ahora = new Date();
      const diffMs = ahora - inicio;
      const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffHoras = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      return { dias: diffDias, horas: diffHoras };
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
