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


  enHorarioSilencioso() {
    if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin) return false;

    const timezone = ENV.horarios.timezone;
    const options = { timeZone: timezone, hour12: false, hour: '2-digit', minute: '2-digit' };
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const parts = formatter.formatToParts(new Date());
    const dict = {};
    parts.forEach(p => dict[p.type] = p.value);

    const horaActual = parseInt(dict.hour, 10);
    const minutoActual = parseInt(dict.minute, 10);
    const minutosActuales = horaActual * 60 + minutoActual;

    const parseTime = (timeStr) => {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + (m || 0);
    };

    const minInicio = parseTime(ENV.horarios.silencioInicio);
    const minFin = parseTime(ENV.horarios.silencioFin);

    if (minInicio < minFin) {
        return minutosActuales >= minInicio && minutosActuales <= minFin;
    } else {
        // Cruza la medianoche (ej. 22:00 a 06:00)
        return minutosActuales >= minInicio || minutosActuales <= minFin;
    }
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
          if (this.enHorarioSilencioso()) {
              log.info(`Alerta detectada [${tipo}] pero ignorada por horario silencioso.`);
              return null;
          }
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
