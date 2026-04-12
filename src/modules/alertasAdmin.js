import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';
import { estadisticas } from './estadisticas.js';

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
    this.cooldowns = new Map();
  }

  enHorarioSilencioso() {
    if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin) return false;
    const opts = { hour: 'numeric', hourCycle: 'h23' };
    if (ENV.horarios.timezone) {
        opts.timeZone = ENV.horarios.timezone;
    }
    const formatter = new Intl.DateTimeFormat('en-US', opts);
    let horaActualStr = formatter.format(new Date());
    if (horaActualStr === '24') horaActualStr = '00';
    const horaActual = parseInt(horaActualStr, 10);

    const inicio = parseInt(ENV.horarios.silencioInicio, 10);
    const fin = parseInt(ENV.horarios.silencioFin, 10);

    if (inicio > fin) {
       return horaActual >= inicio || horaActual < fin;
    } else {
       return horaActual >= inicio && horaActual < fin;
    }
  }

  async procesarMensaje(mensaje, contacto) {
    if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;

    // Check cooldown per contact
    const ahora = Date.now();
    const ultimo = this.cooldowns.get(mensaje.from);
    if (ultimo && (ahora - ultimo) < 5 * 60000) {
       return null; // 5 min cooldown for alerts
    }

    const lower = mensaje.body.toLowerCase();

    // Evaluar categorías secuencialmente con single-pass filter checks
    const esUrgente = this.palabrasUrgentes.filter(p => lower.includes(p)).length > 0;
    if (esUrgente) {
       this.cooldowns.set(mensaje.from, ahora);
       return { tipo: 'urgente' };
    }

    const esOportunidad = this.palabrasOportunidad.filter(p => lower.includes(p)).length > 0;
    if (esOportunidad) {
       this.cooldowns.set(mensaje.from, ahora);
       if (!this.enHorarioSilencioso() && ENV.admin.numero) {
          const num = mensaje.from.split('@')[0];
          await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, `💼 *Oportunidad Detectada*\n\nNúmero: ${num}\nMensaje: "${mensaje.body}"\nLink: wa.me/${num}`);
       }
       return { tipo: 'oportunidad' };
    }

    const esImportante = this.palabrasImportantes.filter(p => lower.includes(p)).length > 0;
    if (esImportante) {
       this.cooldowns.set(mensaje.from, ahora);
       log.warn(`Mensaje importante detectado de ${log.redact(mensaje.from)}`);
       return { tipo: 'importante' };
    }

    return null;
  }
}

export const alertasAdmin = new AlertasAdmin();
