import { ENV } from '../utils/env.js';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';

class AlertasAdmin {
  constructor() {
    this.config = {
      palabrasUrgentes: [
        'urgente', 'emergencia', 'ayuda urgente', 'socorro',
        'me van a deportar', 'detenido', 'hospital'
      ],
      palabrasImportantes: [
        'problema', 'queja', 'reclamo', 'molesto',
        'no funciona', 'mal servicio', 'reembolso'
      ],
      palabrasOportunidad: [
        'quiero contratar', 'me interesa', 'cuanto cuesta',
        'precio', 'cotizacion', 'presupuesto'
      ],
      horarioSilencioso: {
        inicio: 22,
        fin: 7
      }
    };
    this.alertasHoy = [];
  }

  async procesarMensaje(mensaje, contacto) {
    if (!mensaje || typeof mensaje.body !== 'string' || !mensaje.body) {
      return null;
    }

    const body = mensaje.body.toLowerCase().trim();

    // Evaluate sequentially with single-pass filter
    if (this.config.palabrasUrgentes.some(p => body.includes(p))) {
      return { tipo: 'urgente' };
    }

    if (this.config.palabrasOportunidad.some(p => body.includes(p))) {
      this.registrarAlerta('oportunidad', mensaje, contacto);
      return { tipo: 'oportunidad' };
    }

    if (this.config.palabrasImportantes.some(p => body.includes(p))) {
      this.registrarAlerta('importante', mensaje, contacto);
      return { tipo: 'importante' };
    }

    return null;
  }

  registrarAlerta(tipo, mensaje, contacto) {
    const alerta = {
      tipo,
      mensaje: mensaje.body,
      fecha: new Date().toISOString(),
      contacto: {
        nombre: contacto?.pushname || 'Desconocido',
        numero: mensaje.from.split('@')[0]
      }
    };
    this.alertasHoy.push(alerta);
    log.info(`Alerta registrada: [${tipo}] de ${log.redact(alerta.contacto.numero)}`);

    if (tipo === 'oportunidad' && this.debeNotificar()) {
      this.notificarAdmin(alerta);
    }
  }

  debeNotificar() {
    const options = { timeZone: ENV.horarios.timezone || 'America/Denver', hour: 'numeric', hour12: false };
    let hourStr = new Intl.DateTimeFormat('en-US', options).format(new Date());
    if (hourStr === '24') hourStr = '00';
    const hour = parseInt(hourStr, 10);

    if (this.config.horarioSilencioso.inicio > this.config.horarioSilencioso.fin) {
      return hour < this.config.horarioSilencioso.inicio && hour >= this.config.horarioSilencioso.fin;
    }
    return hour < this.config.horarioSilencioso.inicio || hour >= this.config.horarioSilencioso.fin;
  }

  async notificarAdmin(alerta) {
    if (!ENV.admin.numero) return;

    let msg = `💡 *NUEVA OPORTUNIDAD*\n\n`;
    msg += `👤 *De:* ${alerta.contacto.nombre}\n`;
    msg += `📞 *Tel:* ${alerta.contacto.numero}\n\n`;
    msg += `💬 *Mensaje:*\n_${alerta.mensaje}_\n\n`;
    msg += `👆 wa.me/${alerta.contacto.numero}`;

    await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msg);
  }
}

export default new AlertasAdmin();
