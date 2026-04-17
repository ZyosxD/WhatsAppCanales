import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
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
    this.whatsappClient = null;
  }

  setClient(client) {
    this.whatsappClient = client;
  }

  enHorarioSilencioso() {
    // Basic silent hours implementation based on ENV properties
    // Defaulting to none unless specifically configured elsewhere, since not detailed in prompt.
    // Memory says it uses Intl.DateTimeFormat and ENV.horarios.timezone for accurate time calculations.
    if (!ENV.horarios?.timezone) return false;

    try {
      const now = new Date();
      let hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: ENV.horarios.timezone,
        hour: '2-digit',
        hour12: false
      }).format(now);

      // Fix 24 map
      if (hourStr === '24') hourStr = '00';

      const hour = parseInt(hourStr, 10);
      // Example silent hours: 10 PM to 7 AM
      // If we had ENV variables for this we'd use them. Assume standard for now.
      if (hour >= 22 || hour < 7) {
        return true;
      }
    } catch (err) {
      log.error(`Error checking silent hours: ${err.message}`);
    }
    return false;
  }

  async procesarMensaje(mensaje, contacto) {
    if (!mensaje || typeof mensaje.body !== 'string' || !mensaje.body) return null;

    const bodyLower = mensaje.body.toLowerCase();

    // Evaluate sequentially using single-pass filter to match memory req:
    // 'urgente' > 'oportunidad' > 'importante'

    const esUrgente = this.palabrasUrgentes.filter(p => bodyLower.includes(p)).length > 0;
    if (esUrgente) {
      return { tipo: 'urgente' };
    }

    const esOportunidad = this.palabrasOportunidad.filter(p => bodyLower.includes(p)).length > 0;
    if (esOportunidad) {
      await this.notificarOportunidad(mensaje, contacto);
      return { tipo: 'oportunidad' };
    }

    const esImportante = this.palabrasImportantes.filter(p => bodyLower.includes(p)).length > 0;
    if (esImportante) {
      // Just logged per spec
      log.info(`[Alerta] Mensaje importante de ${log.redact(contacto?.numero || mensaje.from)}`);
      return { tipo: 'importante' };
    }

    return null;
  }

  async notificarOportunidad(msg, contactoInfo) {
    if (this.enHorarioSilencioso()) return;
    if (this.whatsappClient && ENV.admin.numero) {
      const nombre = contactoInfo?.nombre || 'Usuario';
      const tel = contactoInfo?.numero || msg.from.replace('@c.us', '');

      let alerta = `💡 *NUEVA OPORTUNIDAD*\n\n`;
      alerta += `👤 ${nombre} - ${tel}\n`;
      alerta += `💬 "${msg.body}"\n\n`;
      alerta += `👆 wa.me/${tel}`;

      const adminId = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
      try {
        await this.whatsappClient.enviarMensaje(adminId, alerta);
      } catch (err) {
        log.error(`Error notificando oportunidad: ${err.message}`);
      }
    }
  }
}

export const alertasAdmin = new AlertasAdmin();
