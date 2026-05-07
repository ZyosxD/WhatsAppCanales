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

      // Check Urgent
      let filtradas = this.palabrasUrgentes.filter(p => body.includes(p));
      if (filtradas.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = filtradas;
      }
      // Check Opportunity
      else {
          filtradas = this.palabrasOportunidad.filter(p => body.includes(p));
          if (filtradas.length > 0) {
              tipo = 'oportunidad';
              palabrasEncontradas = filtradas;
          }
          // Check Important
          else {
              filtradas = this.palabrasImportantes.filter(p => body.includes(p));
              if (filtradas.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = filtradas;
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
