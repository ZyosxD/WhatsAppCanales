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
    if (ENV.horarios.silencioInicio === undefined || ENV.horarios.silencioFin === undefined) {
      return false; // Silent mode not configured
    }

    const timezone = ENV.horarios.timezone;
    const fmtOptions = { timeZone: timezone, hour: '2-digit', minute: '2-digit', hour12: false };
    const formatter = new Intl.DateTimeFormat('en-CA', fmtOptions);
    const partes = formatter.formatToParts(new Date());
    const p = {};
    partes.forEach(part => { p[part.type] = part.value; });
    const currentHour = parseInt(p.hour);

    const inicio = ENV.horarios.silencioInicio;
    const fin = ENV.horarios.silencioFin;

    if (inicio < fin) {
      return currentHour >= inicio && currentHour < fin;
    } else {
      // e.g. 22 to 8
      return currentHour >= inicio || currentHour < fin;
    }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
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

          if (this.enHorarioSilencioso()) {
              log.info(`Notificación admin suprimida (horario silencioso) para alerta: ${tipo}`);
              return null;
          }

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
