import { ENV } from '../utils/env.js';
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

  enHorarioSilencioso() {
      const { silencioInicio, silencioFin, timezone } = ENV.horarios;
      if (silencioInicio === -1 || silencioFin === -1) return false;

      const opciones = {
          timeZone: timezone,
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false
      };
      const formatter = new Intl.DateTimeFormat('en-CA', opciones);
      const parts = formatter.formatToParts(new Date());
      const hourPart = parts.find(p => p.type === 'hour');
      if (!hourPart) return false;

      const horaActual = parseInt(hourPart.value, 10);

      if (silencioInicio < silencioFin) {
          return horaActual >= silencioInicio && horaActual < silencioFin;
      } else {
          // e.g., 22:00 to 06:00
          return horaActual >= silencioInicio || horaActual < silencioFin;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
      if (this.enHorarioSilencioso()) return null;

      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      }
      // Check Opportunity
      else if (this.palabrasOportunidad.some(p => body.includes(p))) {
           tipo = 'oportunidad';
           palabrasEncontradas = this.palabrasOportunidad.filter(p => body.includes(p));
      }
      // Check Important
      else if (this.palabrasImportantes.some(p => body.includes(p))) {
          tipo = 'importante';
          palabrasEncontradas = this.palabrasImportantes.filter(p => body.includes(p));
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
