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
      // Conditionally suppress admin notifications between 10 PM and 7 AM
      const tz = ENV.horarios.timezone;
      if (!tz) return false;
      try {
          const formatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz });
          let hrStr = formatter.format(new Date());
          if (hrStr === '24') hrStr = '00';
          const hr = parseInt(hrStr, 10);
          return hr >= 22 || hr < 7;
      } catch (e) {
          return false;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || typeof mensaje.body !== 'string' || !mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent (single pass filter)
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

          if (this.enHorarioSilencioso()) {
              log.info(`Notificación silenciada por horario silencioso para alerta [${tipo}]`);
              return { tipo, palabras: palabrasEncontradas, silenciada: true };
          }

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
