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

  _getNowZoned() {
      // Not actually used in alertasAdmin in memory, but requested in plan.
      return { now: new Date() };
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || typeof mensaje.body !== 'string') return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent
      palabrasEncontradas = this.palabrasUrgentes.filter(p => body.includes(p));
      if (palabrasEncontradas.length > 0) {
          tipo = 'urgente';
      }
      // Check Opportunity
      else {
          palabrasEncontradas = this.palabrasOportunidad.filter(p => body.includes(p));
          if (palabrasEncontradas.length > 0) {
              tipo = 'oportunidad';
          }
          // Check Important
          else {
              palabrasEncontradas = this.palabrasImportantes.filter(p => body.includes(p));
              if (palabrasEncontradas.length > 0) {
                  tipo = 'importante';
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

export const alertasAdmin = new AlertasAdmin();
export default alertasAdmin;
