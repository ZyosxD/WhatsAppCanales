import { ENV } from '../utils/env.js';
import { controlHumano } from './controlHumano.js';
import { log } from '../utils/logger.js';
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

    // Cooldown para evitar spam de alertas (1 hora por usuario por tipo)
    this.cooldowns = new Map();
  }

  enHorarioSilencioso() {
    const ahora = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: ENV.horarios.timezone,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false
    });
    const partes = formatter.formatToParts(ahora);
    const horaLocal = parseInt(partes.find(p => p.type === 'hour').value, 10);

    const { inicio, fin } = ENV.silencio;
    if (inicio === 0 && fin === 0) return false;

    if (inicio < fin) {
      return horaLocal >= inicio && horaLocal < fin;
    } else {
      // Cruzando la medianoche
      return horaLocal >= inicio || horaLocal < fin;
    }
  }

  estaEnCooldown(whatsappId, tipo) {
    const key = `${whatsappId}_${tipo}`;
    const ultimo = this.cooldowns.get(key);
    if (!ultimo) return false;

    // 1 hora de cooldown
    if (Date.now() - ultimo < 60 * 60 * 1000) return true;
    return false;
  }

  setCooldown(whatsappId, tipo) {
    this.cooldowns.set(`${whatsappId}_${tipo}`, Date.now());
  }

  async procesarMensaje(mensaje, contacto) {
    if (typeof mensaje.body !== 'string') return null;

    const texto = mensaje.body.toLowerCase();
    let tipoAlerta = null;

    if (this.palabrasUrgentes.some(p => texto.includes(p))) tipoAlerta = 'urgente';
    else if (this.palabrasOportunidad.some(p => texto.includes(p))) tipoAlerta = 'oportunidad';
    else if (this.palabrasImportantes.some(p => texto.includes(p))) tipoAlerta = 'importante';

    if (!tipoAlerta) return null;

    if (this.estaEnCooldown(mensaje.from, tipoAlerta)) return { tipo: tipoAlerta };
    this.setCooldown(mensaje.from, tipoAlerta);

    estadisticas.registrarAlerta(tipoAlerta);

    if (tipoAlerta === 'urgente') {
      log.warn(`Alerta URGENTE detectada de ${mensaje.from}`);
      await controlHumano.notificarMensajeUrgente(mensaje, contacto);
    } else if (tipoAlerta === 'oportunidad' && !this.enHorarioSilencioso()) {
      log.info(`Oportunidad detectada de ${mensaje.from}`);
      // Notificación inmediata para oportunidad
      const numero = mensaje.from.replace('@c.us', '');
      const nombre = contacto?.name || contacto?.pushname || numero;

      let msgAdmin = `*💡 NUEVA OPORTUNIDAD DE VENTA*\n\n`;
      msgAdmin += `👤 *De:* ${nombre} (${numero})\n`;
      msgAdmin += `💬 *Mensaje:* "${mensaje.body}"\n\n`;
      msgAdmin += `👆 wa.me/${numero}`;

      try {
        await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msgAdmin);
        // Pausar bot brevemente para que el admin atienda la venta
        controlHumano.pausarContacto(mensaje.from, nombre, numero, "Oportunidad de venta", 1);
      } catch(e) { log.error("Error notificando oportunidad", e) }
    } else if (tipoAlerta === 'importante') {
      log.info(`Mensaje importante detectado de ${mensaje.from}`);
    }

    return { tipo: tipoAlerta, detectado: true };
  }
}

export const alertasAdmin = new AlertasAdmin();
