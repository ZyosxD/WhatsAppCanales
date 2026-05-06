import log from '../utils/logger.js';

class AlertasAdmin {
  constructor() {
    this.palabrasUrgentes = [
      'urgente', 'emergencia', 'ayuda urgente', 'socorro',
      'me van a deportar', 'detenido', 'hospital'
    ];
    this.palabrasImportantes = [
      'problema', 'queja', 'reclamo', 'molesto',
      'no funciona', 'mal servicio', 'reembolso'
    ];
    this.palabrasOportunidad = [
      'quiero contratar', 'me interesa', 'cuanto cuesta',
      'precio', 'cotizacion', 'presupuesto'
    ];
  }

  setControlHumano(ch) {
      this.controlHumano = ch;
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;

      const body = mensaje.body.toLowerCase();

      // Sequential checks with single-pass filter
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          log.warn(`Alerta detectada [urgente]: ${urgentes.map(u => log.redact(u)).join(', ')} en mensaje de ${log.redact(mensaje.from)}`);
          return { tipo: 'urgente', palabras: urgentes };
      }

      const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
      if (oportunidades.length > 0) {
          log.warn(`Alerta detectada [oportunidad]: ${oportunidades.map(o => log.redact(o)).join(', ')} en mensaje de ${log.redact(mensaje.from)}`);
          return { tipo: 'oportunidad', palabras: oportunidades };
      }

      const importantes = this.palabrasImportantes.filter(p => body.includes(p));
      if (importantes.length > 0) {
          log.warn(`Alerta detectada [importante]: ${importantes.map(i => log.redact(i)).join(', ')} en mensaje de ${log.redact(mensaje.from)}`);
          return { tipo: 'importante', palabras: importantes };
      }

      return null;
  }
}

export default new AlertasAdmin();
