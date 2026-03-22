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
      if (!ENV.silencio.inicio || !ENV.silencio.fin) return false;

      const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: ENV.horarios.timezone,
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
      });
      let timeStr = formatter.format(new Date());
      // Explicitly remap '24' to '00'
      if (timeStr.startsWith('24:')) {
          timeStr = timeStr.replace('24:', '00:');
      }

      const [currentHour, currentMinute] = timeStr.split(':').map(Number);
      const [startHour, startMinute] = ENV.silencio.inicio.split(':').map(Number);
      const [endHour, endMinute] = ENV.silencio.fin.split(':').map(Number);

      const currentMins = currentHour * 60 + currentMinute;
      const startMins = startHour * 60 + startMinute;
      const endMins = endHour * 60 + endMinute;

      if (startMins <= endMins) {
          return currentMins >= startMins && currentMins < endMins;
      } else {
          // Crosses midnight
          return currentMins >= startMins || currentMins < endMins;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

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
          if (this.enHorarioSilencioso()) {
              log.info(`Alerta [${tipo}] detectada en horario silencioso, no se notifica.`);
              // Return but mark as silent? The task specifies we conditionally suppress admin notifications during specific hours.
              // If we return null, it won't trigger notification logic in index.js, but also won't be counted if counting depends on it.
              // We can return the alert but with a flag. Let index decide or just return null for notif.
              // Wait, index checks `if (alerta?.tipo === 'urgente') { controlHumano.notificarMensajeUrgente... }`
              // Returning the alert but adding `silenciado` property lets index/stats know.
              log.warn(`Alerta detectada (SILENCIADA) [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);
              return { tipo, palabras: palabrasEncontradas, silenciado: true };
          }
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);
          return { tipo, palabras: palabrasEncontradas, silenciado: false };
      }

      return null;
  }
}

export default new AlertasAdmin();
