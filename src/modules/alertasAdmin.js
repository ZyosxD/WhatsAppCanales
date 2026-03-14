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
      if (!process.env.SILENCIO_INICIO || !process.env.SILENCIO_FIN) {
          return false;
      }

      const ahora = new Date();
      const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: ENV.horarios.timezone,
          hour: 'numeric',
          minute: 'numeric',
          hour12: false
      });

      const parts = formatter.formatToParts(ahora);
      const hour = parseInt(parts.find(p => p.type === 'hour').value, 10);
      const minute = parseInt(parts.find(p => p.type === 'minute').value, 10);

      const [inicioHora, inicioMin] = process.env.SILENCIO_INICIO.split(':').map(Number);
      const [finHora, finMin] = process.env.SILENCIO_FIN.split(':').map(Number);

      const currentMin = hour * 60 + minute;
      const startMin = inicioHora * 60 + inicioMin;
      const endMin = finHora * 60 + finMin;

      if (startMin <= endMin) {
          return currentMin >= startMin && currentMin <= endMin;
      } else {
          return currentMin >= startMin || currentMin <= endMin;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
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
          estadisticas.registrarAlerta(tipo);

          if (this.enHorarioSilencioso()) {
              log.info(`Alerta [${tipo}] suprimida debido al horario silencioso.`);
              return null; // Return null so it doesn't trigger immediate notifications
          }

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
