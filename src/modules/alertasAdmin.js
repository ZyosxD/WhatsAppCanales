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
      hour12: false,
    });

    const ahoraStr = formatter.format(new Date());
    const [ahoraH, ahoraM] = ahoraStr.split(':').map(Number);

    const [inicioH, inicioM] = ENV.silencio.inicio.split(':').map(Number);
    const [finH, finM] = ENV.silencio.fin.split(':').map(Number);

    const ahoraMins = ahoraH * 60 + ahoraM;
    const inicioMins = inicioH * 60 + inicioM;
    const finMins = finH * 60 + finM;

    if (inicioMins < finMins) {
      return ahoraMins >= inicioMins && ahoraMins < finMins;
    } else {
      // Over midnight
      return ahoraMins >= inicioMins || ahoraMins < finMins;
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

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
