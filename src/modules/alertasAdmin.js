import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

export class AlertasAdmin {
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
      if (!ENV.horarios.silenciosoInicio || !ENV.horarios.silenciosoFin) return false;

      const now = new Date();
      // Handle timezone explicitly to prevent parsing errors
      const options = { timeZone: ENV.horarios.timezone, hour12: false, hour: '2-digit', minute: '2-digit' };
      let formatter;
      try {
          formatter = new Intl.DateTimeFormat('en-US', options);
      } catch (e) {
          // Fallback to local time if timezone is invalid
          formatter = new Intl.DateTimeFormat('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
      }

      let [currentHour, currentMin] = formatter.format(now).split(':').map(Number);
      if (currentHour === 24) currentHour = 0; // Fix edge cases with Intl
      const currentTime = currentHour * 60 + currentMin;

      const [startHour, startMin] = ENV.horarios.silenciosoInicio.split(':').map(Number);
      const startTime = startHour * 60 + startMin;

      const [endHour, endMin] = ENV.horarios.silenciosoFin.split(':').map(Number);
      const endTime = endHour * 60 + endMin;

      if (startTime > endTime) {
          // Crosses midnight
          return currentTime >= startTime || currentTime < endTime;
      } else {
          return currentTime >= startTime && currentTime < endTime;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string' || mensaje.body.trim() === '') return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent (highest priority)
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else {
          // Check Opportunity
          const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
          if (oportunidades.length > 0) {
               tipo = 'oportunidad';
               palabrasEncontradas = oportunidades;
          } else {
              // Check Important
              const importantes = this.palabrasImportantes.filter(p => body.includes(p));
              if (importantes.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = importantes;
              }
          }
      }

      if (tipo) {
          // PII redaction
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export const alertasAdmin = new AlertasAdmin();
