import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';

class ControlHumano {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'control-humano.json');
    this.data = this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }

    return {
      config: {
        diasPausaDefault: 7,
        notificarInstantaneo: true,
        incluirLinkDirecto: true
      },
      contactosEnPausa: {}
    };
  }

  guardarDatos() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    } catch (error) {
      log.error('Error guardando control humano', error);
    }
  }

  estaEnPausa(oderId) {
    const contacto = this.data.contactosEnPausa[oderId];
    if (!contacto) return false;

    const hasta = new Date(contacto.hasta);
    const ahora = new Date();

    if (ahora > hasta) {
      // Expiró la pausa, lo reactivamos automáticamente
      this.reactivarContacto(oderId);
      return false;
    }

    return true;
  }

  pausarContacto(oderId, nombre, tel, motivo, dias = this.data.config.diasPausaDefault) {
    const ahora = new Date();
    const hasta = new Date(ahora.getTime() + (dias * 24 * 60 * 60 * 1000));

    this.data.contactosEnPausa[oderId] = {
      oderId,
      nombre,
      telefono: tel,
      motivo,
      fechaInicio: ahora.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa: dias
    };

    this.guardarDatos();
    log.info(`Contacto pausado: ${tel} por ${dias} días (${motivo})`);
  }

  reactivarContacto(oderId) {
    if (this.data.contactosEnPausa[oderId]) {
      delete this.data.contactosEnPausa[oderId];
      this.guardarDatos();
      log.info(`Contacto reactivado: ${oderId}`);
      return true;
    }
    return false;
  }

  extenderPausa(oderId, diasExtra) {
    const contacto = this.data.contactosEnPausa[oderId];
    if (contacto) {
      const hastaActual = new Date(contacto.hasta);
      contacto.hasta = new Date(hastaActual.getTime() + (diasExtra * 24 * 60 * 60 * 1000)).toISOString();
      contacto.diasPausa += diasExtra;
      this.guardarDatos();
      log.info(`Pausa extendida para: ${contacto.telefono} (+${diasExtra} días)`);
      return true;
    }
    return false;
  }

  async notificarNuevoLead(lead) {
    const numero = lead.contacto.numero;
    const whatsappId = lead.contacto.whatsappId;
    const nombre = lead.datos.nombre || lead.contacto.nombre || numero;

    // 1. Pausar el contacto
    this.pausarContacto(whatsappId, nombre, numero, `Lead: ${lead.formulario}`, this.data.config.diasPausaDefault);

    // 2. Notificar al admin
    if (this.data.config.notificarInstantaneo && ENV.admin.numero) {
      let mensajeAdmin = `*🔔 NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
      mensajeAdmin += `👤 *${nombre}* - ${numero}\n`;
      mensajeAdmin += `📋 *Formulario:* ${lead.formulario}\n\n`;

      mensajeAdmin += `*📝 Datos:*\n`;
      for (const [key, value] of Object.entries(lead.datos)) {
        mensajeAdmin += `- ${key}: ${value}\n`;
      }

      mensajeAdmin += `\n*⏸️ Bot pausado ${this.data.config.diasPausaDefault} días*\n`;

      if (this.data.config.incluirLinkDirecto) {
        mensajeAdmin += `\n👆 wa.me/${numero}`;
      }

      try {
        await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, mensajeAdmin);
        log.success(`Admin notificado del nuevo lead: ${numero}`);
      } catch (error) {
        log.error(`Error notificando al admin`, error);
      }
    }
  }

  async notificarMensajeUrgente(msg, contacto) {
    const whatsappId = msg.from;
    const numero = whatsappId.replace('@c.us', '');
    const nombre = contacto?.name || contacto?.pushname || numero;

    // 1. Pausar el contacto por 3 días para emergencias
    this.pausarContacto(whatsappId, nombre, numero, `Urgente`, 3);

    // 2. Notificar al admin
    if (ENV.admin.numero) {
      let mensajeAdmin = `*🚨 ALERTA URGENTE*\n\n`;
      mensajeAdmin += `👤 *De:* ${nombre} (${numero})\n`;
      mensajeAdmin += `💬 *Mensaje:* "${msg.body}"\n\n`;
      mensajeAdmin += `*⏸️ Bot pausado 3 días*\n`;
      mensajeAdmin += `\n👆 wa.me/${numero}`;

      try {
        await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, mensajeAdmin);
        log.success(`Admin notificado de mensaje urgente: ${numero}`);
      } catch (error) {
        log.error(`Error notificando al admin (urgente)`, error);
      }
    }
  }

  listarContactosEnPausa() {
    return Object.values(this.data.contactosEnPausa);
  }

  setDiasPausa(dias) {
    this.data.config.diasPausaDefault = dias;
    this.guardarDatos();
  }

  setNotificacionInstantanea(bool) {
    this.data.config.notificarInstantaneo = bool;
    this.guardarDatos();
  }
}

export const controlHumano = new ControlHumano();
