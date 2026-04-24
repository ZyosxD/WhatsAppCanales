import fs from 'fs';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';

class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = dataFile;
    this.estado = {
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
        const data = fs.readFileSync(this.dataFile, 'utf8');
        const parsed = JSON.parse(data);
        this.estado = { ...this.estado, ...parsed, config: { ...this.estado.config, ...(parsed.config || {}) } };
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }
  }

  guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(() => {
      return fs.promises.writeFile(this.dataFile, JSON.stringify(this.estado, null, 2))
        .catch(err => log.error('Error guardando control humano', err));
    });
    return this.colaEscritura;
  }

  estaEnPausa(from) {
    const contacto = this.estado.contactosEnPausa[from];
    if (!contacto) return false;

    const ahora = new Date();
    const hasta = new Date(contacto.hasta);

    if (ahora < hasta) {
      return true;
    } else {
      delete this.estado.contactosEnPausa[from];
      this.guardarDatos();
      return false;
    }
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
    const diasPausa = dias !== null ? dias : this.estado.config.diasPausaDefault;
    const ahora = new Date();
    const hasta = new Date(ahora.getTime() + diasPausa * 24 * 60 * 60 * 1000);

    this.estado.contactosEnPausa[from] = {
      oderId: from,
      nombre: nombre || 'Desconocido',
      telefono: from.split('@')[0],
      motivo,
      fechaInicio: ahora.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa
    };

    await this.guardarDatos();
    log.info(`Contacto ${log.redact(from)} pausado por ${diasPausa} días. Motivo: ${motivo}`);
  }

  async reactivarContacto(from) {
    if (this.estado.contactosEnPausa[from]) {
      delete this.estado.contactosEnPausa[from];
      await this.guardarDatos();
      log.success(`Contacto ${log.redact(from)} reactivado.`);
      return true;
    }
    return false;
  }

  async extenderPausa(from, diasExtra) {
    const contacto = this.estado.contactosEnPausa[from];
    if (contacto) {
      const hasta = new Date(contacto.hasta);
      hasta.setDate(hasta.getDate() + diasExtra);
      contacto.hasta = hasta.toISOString();
      contacto.diasPausa += diasExtra;
      await this.guardarDatos();
      return true;
    }
    return false;
  }

  async notificarNuevoLead(lead) {
    if (!this.estado.config.notificarInstantaneo) return;

    await this.pausarContacto(
      lead.contacto.whatsappId,
      lead.contacto.nombre,
      `Lead: ${lead.formulario}`,
      this.estado.config.diasPausaDefault
    );

    if (ENV.admin.numero) {
      let msg = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
      msg += `👤 *Nombre:* ${lead.contacto.nombre}\n`;
      msg += `📞 *Teléfono:* ${lead.contacto.numero}\n`;
      msg += `📋 *Formulario:* ${lead.formulario}\n\n`;
      msg += `📝 *Datos:*\n`;
      for (const [key, value] of Object.entries(lead.datos)) {
        msg += `- ${key}: ${value}\n`;
      }
      msg += `\n⏸️ Bot pausado por ${this.estado.config.diasPausaDefault} días.\n`;
      if (this.estado.config.incluirLinkDirecto) {
        msg += `👆 wa.me/${lead.contacto.numero}`;
      }

      await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msg);
    }
  }

  async notificarMensajeUrgente(mensaje, contacto) {
    if (!contacto && mensaje.getContact) {
      contacto = await mensaje.getContact();
    }

    const nombre = contacto?.pushname || contacto?.name || 'Desconocido';
    const numero = mensaje.from.replace('@c.us', '');

    await this.pausarContacto(mensaje.from, nombre, 'Mensaje Urgente', 3);

    if (ENV.admin.numero) {
      let msg = `🚨 *ALERTA URGENTE*\n\n`;
      msg += `👤 *De:* ${nombre}\n`;
      msg += `📞 *Teléfono:* ${numero}\n\n`;
      msg += `💬 *Mensaje:*\n_${mensaje.body}_\n\n`;
      msg += `⏸️ Bot pausado por 3 días.\n`;
      msg += `👆 wa.me/${numero}`;

      await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msg);
    }
  }

  listarContactosEnPausa() {
    return Object.values(this.estado.contactosEnPausa);
  }

  setDiasPausa(dias) {
    this.estado.config.diasPausaDefault = dias;
    this.guardarDatos();
  }

  setNotificacionInstantanea(bool) {
    this.estado.config.notificarInstantaneo = bool;
    this.guardarDatos();
  }
}

export default new ControlHumano();
