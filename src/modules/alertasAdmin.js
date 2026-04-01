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

  _enHorarioSilencioso() {
      if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin || !ENV.horarios.timezone) return false;
      const now = new Date();
      const opts = { timeZone: ENV.horarios.timezone, hour12: false, hour: '2-digit', minute: '2-digit' };
      let timeStr = new Intl.DateTimeFormat('en-US', opts).format(now);
      if (timeStr.startsWith('24:')) {
          timeStr = '00:' + timeStr.substring(3);
      }
      const actualMinutes = parseInt(timeStr.split(':')[0]) * 60 + parseInt(timeStr.split(':')[1]);
      const inicioMinutes = parseInt(ENV.horarios.silencioInicio.split(':')[0]) * 60 + parseInt(ENV.horarios.silencioInicio.split(':')[1] || 0);
      const finMinutes = parseInt(ENV.horarios.silencioFin.split(':')[0]) * 60 + parseInt(ENV.horarios.silencioFin.split(':')[1] || 0);

      if (inicioMinutes < finMinutes) {
          return actualMinutes >= inicioMinutes && actualMinutes <= finMinutes;
      } else {
          return actualMinutes >= inicioMinutes || actualMinutes <= finMinutes;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string' || !mensaje.body.trim()) return null;

      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check sequentially with single-pass filter
      palabrasEncontradas = this.palabrasUrgentes.filter(p => body.includes(p));
      if (palabrasEncontradas.length > 0) {
          tipo = 'urgente';
      } else {
          palabrasEncontradas = this.palabrasOportunidad.filter(p => body.includes(p));
          if (palabrasEncontradas.length > 0) {
              tipo = 'oportunidad';
          } else {
              palabrasEncontradas = this.palabrasImportantes.filter(p => body.includes(p));
              if (palabrasEncontradas.length > 0) {
                  tipo = 'importante';
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);

          if (this._enHorarioSilencioso() && tipo !== 'urgente') {
              log.info(`Alerta [${tipo}] suprimida por horario silencioso.`);
              return null;
          }

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
