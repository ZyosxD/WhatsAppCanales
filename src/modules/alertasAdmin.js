import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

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
    if (ENV.horarios.silencioInicio === null || ENV.horarios.silencioFin === null) {
      return false;
    }

    const formatter = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: ENV.horarios.timezone
    });

    let currentHourStr = formatter.format(new Date());
    let currentHour = parseInt(currentHourStr, 10);
    if (currentHour === 24) currentHour = 0;

    const inicio = ENV.horarios.silencioInicio;
    const fin = ENV.horarios.silencioFin;

    if (inicio < fin) {
      return currentHour >= inicio && currentHour < fin;
    } else {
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

          if (this.enHorarioSilencioso() && tipo !== 'urgente') {
             log.info(`En horario silencioso, omitiendo notificación para alerta: ${tipo}`);
             return { tipo, palabras: palabrasEncontradas, suprimirNotificacion: true };
          }

          return { tipo, palabras: palabrasEncontradas, suprimirNotificacion: false };
      }

      return null;
  }
}

export default new AlertasAdmin();
