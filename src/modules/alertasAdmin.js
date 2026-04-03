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
      if (!process.env.SILENCIO_INICIO || !process.env.SILENCIO_FIN) return false;

      const optsTime = { hour: 'numeric', minute: 'numeric', hour12: false };
      if (ENV.horarios.timezone) optsTime.timeZone = ENV.horarios.timezone;
      let timeStr = new Intl.DateTimeFormat('en-US', optsTime).format(new Date());
      if (timeStr.startsWith('24:')) {
          timeStr = '00:' + timeStr.split(':')[1];
      }
      const [nowH, nowM] = timeStr.split(':').map(Number);
      const [startH, startM] = process.env.SILENCIO_INICIO.split(':').map(Number);
      const [endH, endM] = process.env.SILENCIO_FIN.split(':').map(Number);

      const nowMinutes = nowH * 60 + nowM;
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;

      if (startMinutes <= endMinutes) {
          return nowMinutes >= startMinutes && nowMinutes < endMinutes;
      } else {
          return nowMinutes >= startMinutes || nowMinutes < endMinutes;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;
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
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
