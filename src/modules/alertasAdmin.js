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
      const inicio = parseInt(process.env.SILENCIO_INICIO);
      const fin = parseInt(process.env.SILENCIO_FIN);

      if (isNaN(inicio) || isNaN(fin)) return false;

      const tz = ENV.horarios.timezone || 'UTC';
      const formatterHour = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hour: '2-digit',
          hour12: false
      });
      let hourStr = formatterHour.format(new Date());
      if (hourStr === '24') hourStr = '00';
      const currentHour = parseInt(hourStr);

      if (inicio < fin) {
          return currentHour >= inicio && currentHour < fin;
      } else {
          // Crosses midnight
          return currentHour >= inicio || currentHour < fin;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent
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
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          if (this.enHorarioSilencioso() && tipo !== 'urgente') {
              log.info('Horario silencioso activo. No se enviará notificación de alerta (excepto urgentes).');
              return null; // Return null to prevent further action for non-urgent alerts during silent hours. Or handle it at the caller level.
          }

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
