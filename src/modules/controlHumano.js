import fs from 'fs/promises';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';

class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = dataFile;
    this.config = {
      diasPausaDefault: 7,
      notificarInstantaneo: true,
      incluirLinkDirecto: true
    };
    this.contactosEnPausa = {};
    this.colaEscritura = Promise.resolve();
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      const parsed = JSON.parse(data);
      this.config = parsed.config || this.config;
      this.contactosEnPausa = parsed.contactosEnPausa || {};
    } catch (error) {
      if (error.code !== 'ENOENT') {
         log.error('Error inicializando control humano', error);
      }
    }
  }

  async guardar() {
    this.colaEscritura = this.colaEscritura.then(() =>
      fs.writeFile(this.dataFile, JSON.stringify({
        config: this.config,
        contactosEnPausa: this.contactosEnPausa
      }, null, 2), 'utf8')
    ).catch(err => log.error('Error guardando control humano', err));
    return this.colaEscritura;
  }

  estaEnPausa(from) {
    const contacto = this.contactosEnPausa[from];
    if (!contacto) return false;

    const ahora = new Date();
    const hasta = new Date(contacto.hasta);

    if (ahora > hasta) {
      // Expiró
      delete this.contactosEnPausa[from];
      this.guardar().catch(err => log.error('Error limpiando pausa', err));
      return false;
    }
    return true;
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
    const diasPausa = dias !== null ? dias : this.config.diasPausaDefault;
    const ahora = new Date();
    const hasta = new Date(ahora.getTime() + diasPausa * 24 * 60 * 60 * 1000);

    this.contactosEnPausa[from] = {
      oderId: from,
      nombre,
      telefono: from.split('@')[0],
      motivo,
      fechaInicio: ahora.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa
    };
    await this.guardar();
    log.info(`Contacto ${log.redact(from)} pausado por ${diasPausa} días.`);
  }

  async reactivarContacto(from) {
    if (this.contactosEnPausa[from]) {
       delete this.contactosEnPausa[from];
       await this.guardar();
       log.info(`Contacto ${log.redact(from)} reactivado manualmente.`);
       return true;
    }
    return false;
  }

  async extenderPausa(from, diasExtra) {
     if (this.contactosEnPausa[from]) {
        const actual = new Date(this.contactosEnPausa[from].hasta);
        this.contactosEnPausa[from].hasta = new Date(actual.getTime() + diasExtra * 24 * 60 * 60 * 1000).toISOString();
        this.contactosEnPausa[from].diasPausa += diasExtra;
        await this.guardar();
        return true;
     }
     return false;
  }

  async notificarNuevoLead(lead) {
    // 1. Pausa el contacto por 7 días
    await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`, 7);

    if (!this.config.notificarInstantaneo) return;

    // 2. Notifica al Admin
    const adminNum = ENV.admin.numero;
    if (!adminNum) return;

    let msg = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
    msg += `👤 *${lead.contacto.nombre}* - ${lead.contacto.numero}\n`;
    msg += `📋 Formulario: ${lead.formulario}\n📝 Datos:\n`;
    for (const [k, v] of Object.entries(lead.datos)) {
       msg += `  - ${k}: ${v}\n`;
    }
    msg += `\n⏸️ Bot pausado 7 días para este contacto.\n`;
    if (this.config.incluirLinkDirecto) {
       msg += `👆 wa.me/${lead.contacto.numero}`;
    }

    const adminId = `${adminNum}@c.us`;
    await whatsappClient.enviarMensaje(adminId, msg);
    log.info(`Notificación enviada al admin para el lead de ${log.redact(lead.contacto.whatsappId)}.`);
  }

  // Exact signature required by tests/memory (async notificarMensajeUrgente(msg))
  async notificarMensajeUrgente(msg) {
    const from = msg.from;
    const num = from.split('@')[0];
    const notifyId = ENV.admin.numero ? `${ENV.admin.numero}@c.us` : null;

    await this.pausarContacto(from, 'Desconocido', 'Mensaje Urgente', 3);

    if (notifyId) {
      const alertaStr = `🚨 *ALERTA URGENTE*\n\nNúmero: ${num}\nMensaje: "${msg.body}"\n\n⏸️ Bot pausado 3 días. Contactar: wa.me/${num}`;
      await whatsappClient.enviarMensaje(notifyId, alertaStr);
      log.info(`Alerta urgente notificada para ${log.redact(from)}`);
    }
  }

  listarContactosEnPausa() {
    return Object.values(this.contactosEnPausa);
  }

  async setDiasPausa(dias) {
    this.config.diasPausaDefault = dias;
    await this.guardar();
  }

  async setNotificacionInstantanea(bool) {
    this.config.notificarInstantaneo = bool;
    await this.guardar();
  }
}

export const controlHumano = new ControlHumano();
