import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';

class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = path.resolve(dataFile);
    this.datos = {
      config: {
        diasPausaDefault: 7,
        notificarInstantaneo: true,
        incluirLinkDirecto: true
      },
      contactosEnPausa: {}
    };
    this.colaEscritura = Promise.resolve();
    this.whatsappClient = null;
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        const parsed = JSON.parse(fileContent);
        this.datos = { ...this.datos, ...parsed };
      }
    } catch (error) {
      log.error('Error cargando control-humano.json', error.message);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
        await fs.promises.writeFile(this.dataFile, JSON.stringify(this.datos, null, 2), 'utf-8');
      } catch (error) {
        log.error('Error al guardar control humano:', error.message);
      }
    });
    return this.colaEscritura;
  }

  setClient(client) {
    this.whatsappClient = client;
  }

  estaEnPausa(oderId) {
    const contacto = this.datos.contactosEnPausa[oderId];
    if (!contacto) return false;

    const ahora = new Date();
    const hasta = new Date(contacto.hasta);

    if (ahora < hasta) {
      return true;
    } else {
      // Expirado
      delete this.datos.contactosEnPausa[oderId];
      this.guardarDatos();
      return false;
    }
  }

  async pausarContacto(from, nombre, tel, motivo, dias = null) {
    const diasPausa = dias !== null ? dias : this.datos.config.diasPausaDefault;
    const ahora = new Date();
    const hasta = new Date();
    hasta.setDate(ahora.getDate() + diasPausa);

    this.datos.contactosEnPausa[from] = {
      oderId: from,
      nombre,
      telefono: tel,
      motivo,
      fechaInicio: ahora.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa
    };

    await this.guardarDatos();
    log.info(`[ControlHumano] Contacto pausado: ${log.redact(tel)} por ${diasPausa} días.`);
  }

  async reactivarContacto(oderId) {
    if (this.datos.contactosEnPausa[oderId]) {
      delete this.datos.contactosEnPausa[oderId];
      await this.guardarDatos();
      log.info(`[ControlHumano] Contacto reactivado: ${log.redact(oderId)}`);
      return true;
    }
    return false;
  }

  async extenderPausa(oderId, diasExtra) {
    const contacto = this.datos.contactosEnPausa[oderId];
    if (contacto) {
      const hasta = new Date(contacto.hasta);
      hasta.setDate(hasta.getDate() + diasExtra);
      contacto.hasta = hasta.toISOString();
      contacto.diasPausa += diasExtra;
      await this.guardarDatos();
      log.info(`[ControlHumano] Pausa extendida para ${log.redact(oderId)} por ${diasExtra} días.`);
      return true;
    }
    return false;
  }

  async notificarNuevoLead(lead) {
    if (!this.datos.config.notificarInstantaneo) return;

    const dias = this.datos.config.diasPausaDefault;

    // Pause the contact
    await this.pausarContacto(
      lead.contacto.whatsappId,
      lead.contacto.nombre,
      lead.contacto.numero,
      `Lead: ${lead.formulario}`,
      dias
    );

    // Notify Admin
    if (this.whatsappClient && ENV.admin.numero) {
      let msg = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
      msg += `👤 ${lead.contacto.nombre} - ${lead.contacto.numero}\n`;
      msg += `📋 Formulario: ${lead.formulario}\n\n`;
      msg += `📝 *Datos:*\n`;
      Object.entries(lead.datos).forEach(([k, v]) => {
        msg += `- ${k}: ${v}\n`;
      });
      msg += `\n⏸️ Bot pausado ${dias} días\n`;

      if (this.datos.config.incluirLinkDirecto) {
        msg += `👆 wa.me/${lead.contacto.numero}`;
      }

      const adminId = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
      await this.whatsappClient.enviarMensaje(adminId, msg);
    }
  }

  // Expects 'msg' object from whatsapp-web.js
  async notificarMensajeUrgente(msg) {
    const from = msg.from;
    const contacto = await msg.getContact();
    const nombre = contacto.name || contacto.pushname || 'Usuario';
    const tel = from.replace('@c.us', '');

    // Urgente = 3 días pausa
    await this.pausarContacto(from, nombre, tel, 'Mensaje Urgente', 3);

    if (this.whatsappClient && ENV.admin.numero) {
      let alerta = `🚨 *ALERTA URGENTE*\n\n`;
      alerta += `👤 ${nombre} - ${tel}\n`;
      alerta += `💬 Mensaje: "${msg.body}"\n\n`;
      alerta += `⏸️ Bot pausado 3 días\n`;
      if (this.datos.config.incluirLinkDirecto) {
        alerta += `👆 wa.me/${tel}`;
      }

      const adminId = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
      await this.whatsappClient.enviarMensaje(adminId, alerta);
    }
  }

  listarContactosEnPausa() {
    return Object.values(this.datos.contactosEnPausa);
  }

  async setDiasPausa(dias) {
    this.datos.config.diasPausaDefault = dias;
    await this.guardarDatos();
  }

  async setNotificacionInstantanea(bool) {
    this.datos.config.notificarInstantaneo = bool;
    await this.guardarDatos();
  }
}

export const controlHumano = new ControlHumano();
