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
      const { silencioInicio, silencioFin, timezone } = ENV.horarios;
      if (!silencioInicio || !silencioFin || !timezone) return false;

      const ahora = new Date();
      const options = { timeZone: timezone, hour: 'numeric', minute: 'numeric', hour12: false };
      const formatter = new Intl.DateTimeFormat('en-US', options);

      const parts = formatter.formatToParts(ahora);
      let currentHour = parts.find(p => p.type === 'hour').value;
      const currentMinute = parts.find(p => p.type === 'minute').value;

      if (currentHour === '24') currentHour = '00';

      const currentTimeStr = `${currentHour.padStart(2, '0')}:${currentMinute.padStart(2, '0')}`;

      // Handle simple range (e.g. 08:00 - 18:00) vs crossing midnight (e.g. 23:00 - 07:00)
      if (silencioInicio < silencioFin) {
          return currentTimeStr >= silencioInicio && currentTimeStr <= silencioFin;
      } else {
          return currentTimeStr >= silencioInicio || currentTimeStr <= silencioFin;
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
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);
          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
