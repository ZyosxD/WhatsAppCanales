import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import estadisticas from './estadisticas.js';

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

      const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: ENV.horarios.timezone,
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
      });
      const timeStr = formatter.format(new Date());
      let [hourStr, minuteStr] = timeStr.split(':');
      let currentHour = parseInt(hourStr, 10);
      const currentMinute = parseInt(minuteStr, 10);

      // Explicitly remap '24' to '0'
      if (currentHour === 24) {
          currentHour = 0;
      }

      const currentMinutes = currentHour * 60 + currentMinute;

      const [inicioH, inicioM] = ENV.horarios.silencioInicio.split(':').map(Number);
      const [finH, finM] = ENV.horarios.silencioFin.split(':').map(Number);
      const inicioMinutes = inicioH * 60 + inicioM;
      const finMinutes = finH * 60 + finM;

      if (inicioMinutes < finMinutes) {
          return currentMinutes >= inicioMinutes && currentMinutes <= finMinutes;
      } else {
          // Crosses midnight
          return currentMinutes >= inicioMinutes || currentMinutes <= finMinutes;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // 1. Check Urgent
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else {
          // 2. Check Opportunity
          const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
          if (oportunidades.length > 0) {
              tipo = 'oportunidad';
              palabrasEncontradas = oportunidades;
          } else {
              // 3. Check Important
              const importantes = this.palabrasImportantes.filter(p => body.includes(p));
              if (importantes.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = importantes;
              }
          }
      }

      if (tipo) {
          estadisticas.registrarAlerta(tipo);

          if (this.enHorarioSilencioso()) {
              log.info(`Alerta [${tipo}] detectada en horario silencioso. No se notifica admin.`);
              return { tipo: 'silenciado', originalTipo: tipo, palabras: palabrasEncontradas };
          }

          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
