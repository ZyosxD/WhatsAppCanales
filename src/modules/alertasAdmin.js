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

  // Need to inject controlHumano dependency or use it
  setControlHumano(ch) {
      this.controlHumano = ch;
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Evaluate sequentially in prioritized order: urgente > oportunidad > importante
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
      const importantes = this.palabrasImportantes.filter(p => body.includes(p));

      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else if (oportunidades.length > 0) {
          tipo = 'oportunidad';
          palabrasEncontradas = oportunidades;
      } else if (importantes.length > 0) {
          tipo = 'importante';
          palabrasEncontradas = importantes;
      }

      if (tipo) {
          // Timezone midnight fix context might be applicable in logging/scheduling, but not directly parsing time here.
          // Applying log.redact for PII, keeping keywords plain.
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
