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
      if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin) return false;

      try {
          const formatter = new Intl.DateTimeFormat('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
              timeZone: ENV.horarios.timezone
          });
          const timeString = formatter.format(new Date());
          const [currentHour, currentMinute] = timeString.split(':').map(Number);
          const currentTime = currentHour * 60 + currentMinute;

          const [startHour, startMinute] = ENV.horarios.silencioInicio.split(':').map(Number);
          const startTime = startHour * 60 + startMinute;

          const [endHour, endMinute] = ENV.horarios.silencioFin.split(':').map(Number);
          let endTime = endHour * 60 + endMinute;

          if (endTime < startTime) {
              // Wrap around midnight
              if (currentTime >= startTime || currentTime <= endTime) {
                  return true;
              }
          } else {
              if (currentTime >= startTime && currentTime <= endTime) {
                  return true;
              }
          }
      } catch (error) {
          log.error('Error verificando horario silencioso', error);
      }
      return false;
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
