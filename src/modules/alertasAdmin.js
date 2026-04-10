import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

class AlertasAdmin {
  constructor() {
    this.palabrasUrgentes = [
      'urgente', 'emergencia', 'ayuda urgente', 'socorro',
      'me van a deportar', 'detenido', 'hospital'
    ];

    this.palabrasOportunidad = [
      'quiero contratar', 'me interesa', 'cuanto cuesta',
      'precio', 'cotizacion', 'presupuesto'
    ];

    this.palabrasImportantes = [
      'problema', 'queja', 'reclamo', 'molesto',
      'no funciona', 'mal servicio', 'reembolso'
    ];
  }

  enHorarioSilencioso() {
    if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin || !ENV.horarios.timezone) {
        return false;
    }

    try {
        const options = { timeZone: ENV.horarios.timezone, hour: 'numeric', hour12: false };
        const nowHourStr = new Intl.DateTimeFormat('en-US', options).format(new Date());
        let nowHour = parseInt(nowHourStr, 10);
        if (nowHourStr === '24') nowHour = 0;

        const inicio = parseInt(ENV.horarios.silencioInicio, 10);
        const fin = parseInt(ENV.horarios.silencioFin, 10);

        if (inicio < fin) {
            return nowHour >= inicio && nowHour < fin;
        } else {
            return nowHour >= inicio || nowHour < fin;
        }
    } catch (e) {
        log.error('Error calculando horario silencioso:', e);
        return false;
    }
  }

  async procesarMensaje(mensaje, contacto) {
    if (!mensaje || typeof mensaje.body !== 'string' || !mensaje.body.trim()) {
        return null;
    }

    const bodyLower = mensaje.body.toLowerCase();

    // Evaluate sequentially using a single-pass .filter() equivalent logic via .some() for early exit,
    // but the prompt says: "uses single-pass .filter() checks per category to optimize performance by avoiding redundant array traversals"

    const esUrgente = this.palabrasUrgentes.filter(p => bodyLower.includes(p)).length > 0;
    if (esUrgente) {
        log.warn(`Alerta URGENTE detectada de ${log.redact(contacto?.pushname || 'Desconocido')} (${log.redact(mensaje.from)})`);
        return { tipo: 'urgente', palabra: this.palabrasUrgentes.find(p => bodyLower.includes(p)) };
    }

    const esOportunidad = this.palabrasOportunidad.filter(p => bodyLower.includes(p)).length > 0;
    if (esOportunidad) {
        if (!this.enHorarioSilencioso()) {
            log.info(`Alerta OPORTUNIDAD detectada de ${log.redact(contacto?.pushname || 'Desconocido')} (${log.redact(mensaje.from)})`);
        }
        return { tipo: 'oportunidad', palabra: this.palabrasOportunidad.find(p => bodyLower.includes(p)) };
    }

    const esImportante = this.palabrasImportantes.filter(p => bodyLower.includes(p)).length > 0;
    if (esImportante) {
        log.info(`Alerta IMPORTANTE detectada de ${log.redact(contacto?.pushname || 'Desconocido')} (${log.redact(mensaje.from)})`);
        return { tipo: 'importante', palabra: this.palabrasImportantes.find(p => bodyLower.includes(p)) };
    }

    return null;
  }
}

export default new AlertasAdmin();
