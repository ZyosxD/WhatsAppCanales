import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';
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

  enHorarioSilencioso() {
      if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin || !ENV.horarios.timezone) return false;
      try {
          const now = new Date();
          const timeStr = new Intl.DateTimeFormat('en-US', {
              timeZone: ENV.horarios.timezone, hour: 'numeric', minute: 'numeric', hour12: false
          }).format(now);

          let [h, m] = timeStr.split(':');
          if (h === '24') h = '00';
          const timeNum = parseInt(h) * 100 + parseInt(m);

          const sInicio = parseInt(ENV.horarios.silencioInicio.replace(':', ''));
          const sFin = parseInt(ENV.horarios.silencioFin.replace(':', ''));

          if (sInicio < sFin) {
              return timeNum >= sInicio && timeNum <= sFin;
          } else {
              return timeNum >= sInicio || timeNum <= sFin;
          }
      } catch (e) {
          log.error('Error calculando horario silencioso', e.message);
          return false;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string' || mensaje.body.trim() === '') return null;
      if (this.enHorarioSilencioso()) return null;

      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Memory requirement: sequential single-pass filter checks
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else {
          const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
          if (oportunidades.length > 0) {
              tipo = 'oportunidad';
              palabrasEncontradas = oportunidades;
          } else {
              const importantes = this.palabrasImportantes.filter(p => body.includes(p));
              if (importantes.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = importantes;
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${log.redact(mensaje.from)}`);
          estadisticas.registrarAlerta(tipo);
          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
