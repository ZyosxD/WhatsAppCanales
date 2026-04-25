import fs from 'fs';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';

class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = dataFile;
    this.data = {
      config: {
        diasPausaDefault: 7,
        notificarInstantaneo: true,
        incluirLinkDirecto: true
      },
      contactosEnPausa: {}
    };
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const d = fs.readFileSync(this.dataFile, 'utf8');
        this.data = JSON.parse(d);
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando datos de control humano', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(this.dataFile, JSON.stringify(this.data, null, 2));
      } catch (error) {
        log.error('Error guardando datos de control humano', error);
      }
    });
    return this.colaEscritura;
  }

  estaEnPausa(oderId) {
    const contacto = this.data.contactosEnPausa[oderId];
    if (!contacto) return false;

    const hasta = new Date(contacto.hasta);
    const ahora = new Date();

    if (ahora > hasta) {
      delete this.data.contactosEnPausa[oderId];
      this.guardarDatos();
      return false;
    }

    return true;
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
    const diasPausa = dias || this.data.config.diasPausaDefault;
    const fechaInicio = new Date();
    const hasta = new Date();
    hasta.setDate(hasta.getDate() + diasPausa);

    let telefono = from;
    if (from.includes('@c.us')) {
        telefono = from.replace('@c.us', '');
    }

    this.data.contactosEnPausa[from] = {
      oderId: from,
      nombre,
      telefono,
      motivo,
      fechaInicio: fechaInicio.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa
    };

    await this.guardarDatos();
    log.info(`Contacto ${log.redact(from)} pausado por ${diasPausa} días. Motivo: ${motivo}`);
  }

  async reactivarContacto(oderId) {
    if (this.data.contactosEnPausa[oderId]) {
      delete this.data.contactosEnPausa[oderId];
      await this.guardarDatos();
      log.success(`Contacto ${log.redact(oderId)} reactivado`);
      return true;
    }
    return false;
  }

  async extenderPausa(oderId, diasExtra) {
     if (this.data.contactosEnPausa[oderId]) {
         const hasta = new Date(this.data.contactosEnPausa[oderId].hasta);
         hasta.setDate(hasta.getDate() + diasExtra);
         this.data.contactosEnPausa[oderId].hasta = hasta.toISOString();
         this.data.contactosEnPausa[oderId].diasPausa += diasExtra;
         await this.guardarDatos();
         return true;
     }
     return false;
  }

  async notificarNuevoLead(lead) {
    if (!this.data.config.notificarInstantaneo) return;

    await this.pausarContacto(
        lead.contacto.whatsappId,
        lead.contacto.nombre,
        `Lead: ${lead.formulario}`
    );

    if (ENV.admin.numero) {
        const adminId = `${ENV.admin.numero}@c.us`;
        let msg = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
        msg += `👤 *${lead.contacto.nombre}*\n`;
        msg += `📞 ${lead.contacto.numero}\n`;
        msg += `📋 Formulario: ${lead.formulario}\n\n`;
        msg += `*📝 Datos:*\n`;
        for (const [key, value] of Object.entries(lead.datos)) {
            msg += `- ${key}: ${value}\n`;
        }
        msg += `\n⏸️ *Bot pausado por ${this.data.config.diasPausaDefault} días*\n`;

        if (this.data.config.incluirLinkDirecto) {
            msg += `\n👆 wa.me/${lead.contacto.numero}`;
        }

        await whatsappClient.enviarMensaje(adminId, msg);
    }
  }

  async notificarMensajeUrgente(mensaje, contacto) {
      if (!contacto) {
          contacto = await mensaje.getContact();
      }

      const nombre = contacto.pushname || contacto.name || 'Desconocido';
      const telefono = mensaje.from.replace('@c.us', '');

      await this.pausarContacto(mensaje.from, nombre, 'Alerta Urgente', 3);

      if (ENV.admin.numero) {
          const adminId = `${ENV.admin.numero}@c.us`;
          let msg = `🚨 *ALERTA URGENTE*\n\n`;
          msg += `👤 *${nombre}* (${telefono}) requiere atención inmediata.\n\n`;
          msg += `💬 "${mensaje.body}"\n\n`;
          msg += `⏸️ *Bot pausado por 3 días*\n`;

          if (this.data.config.incluirLinkDirecto) {
              msg += `\n👆 wa.me/${telefono}`;
          }

          await whatsappClient.enviarMensaje(adminId, msg);
      }
  }

  listarContactosEnPausa() {
      return Object.values(this.data.contactosEnPausa);
  }

  async setDiasPausa(dias) {
      this.data.config.diasPausaDefault = dias;
      await this.guardarDatos();
  }

  async setNotificacionInstantanea(bool) {
      this.data.config.notificarInstantaneo = bool;
      await this.guardarDatos();
  }
}

export default new ControlHumano();
