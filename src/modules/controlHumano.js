import fs from 'fs';
import path from 'path';
import { whatsappClient } from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

export class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = dataFile;
    this.config = {
      diasPausaDefault: 7,
      notificarInstantaneo: true,
      incluirLinkDirecto: true
    };
    this.contactosEnPausa = {};
    this.colaEscritura = Promise.resolve();

    const dataDir = path.dirname(this.dataFile);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const data = fs.readFileSync(this.dataFile, 'utf8');
        const json = JSON.parse(data);
        this.config = json.config || this.config;
        this.contactosEnPausa = json.contactosEnPausa || {};
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }
  }

  guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(() => {
        return fs.promises.writeFile(this.dataFile, JSON.stringify({
            config: this.config,
            contactosEnPausa: this.contactosEnPausa
        }, null, 2));
    }).catch(error => {
        log.error('Error guardando control humano', error);
    });
    return this.colaEscritura;
  }

  estaEnPausa(from) {
      const pausa = this.contactosEnPausa[from];
      if (!pausa) return false;

      const hasta = new Date(pausa.hasta);
      // Remove milliseconds for comparison as sometimes JSON parsing mismatch
      hasta.setMilliseconds(0);
      const now = new Date();
      now.setMilliseconds(0);

      if (now > hasta) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return false;
      }
      return true;
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
      const diasPausa = dias !== null ? dias : this.config.diasPausaDefault;
      const hasta = new Date();
      hasta.setDate(hasta.getDate() + diasPausa);

      this.contactosEnPausa[from] = {
          id: from,
          nombre,
          motivo,
          fechaInicio: new Date().toISOString(),
          hasta: hasta.toISOString(),
          diasPausa
      };
      await this.guardarDatos();
      log.info(`Contacto pausado: ${log.redact(nombre)} (${log.redact(from)}) por ${diasPausa} días.`);
  }

  async reactivarContacto(from) {
      if (this.contactosEnPausa[from]) {
          delete this.contactosEnPausa[from];
          await this.guardarDatos();
          log.info(`Contacto reactivado: ${log.redact(from)}`);
          return true;
      }
      return false;
  }

  async extenderPausa(from, diasExtra) {
      if (this.contactosEnPausa[from]) {
          const hasta = new Date(this.contactosEnPausa[from].hasta);
          hasta.setDate(hasta.getDate() + diasExtra);
          this.contactosEnPausa[from].hasta = hasta.toISOString();
          this.contactosEnPausa[from].diasPausa += diasExtra;
          await this.guardarDatos();
          return true;
      }
      return false;
  }

  listarContactosEnPausa() {
      return Object.values(this.contactosEnPausa);
  }

  async setDiasPausa(dias) {
      this.config.diasPausaDefault = dias;
      await this.guardarDatos();
  }

  async setNotificacionInstantanea(bool) {
      this.config.notificarInstantaneo = bool;
      await this.guardarDatos();
  }

  async notificarNuevoLead(lead) {
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`);

      if (this.config.notificarInstantaneo && ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          const mensaje = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n` +
                          `👤 ${lead.contacto.nombre}\n` +
                          `📞 ${lead.contacto.numero}\n` +
                          `📋 Formulario: ${lead.formulario}\n` +
                          `⏸️ Bot pausado ${this.config.diasPausaDefault} días\n` +
                          (this.config.incluirLinkDirecto ? `👆 https://wa.me/${lead.contacto.numero}` : '');

          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
      }
  }

  async notificarMensajeUrgente(msg) {
      let pushname = 'Desconocido';
      if (msg.getContact) {
         try {
             const contacto = await msg.getContact();
             pushname = contacto.pushname || pushname;
         } catch (e) {}
      }

      await this.pausarContacto(msg.from, pushname, 'Mensaje Urgente', 3);
       if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            const aviso = `🚨 *ALERTA URGENTE*\n\n` +
                          `👤 ${pushname}\n` +
                          `📞 ${msg.from.replace('@c.us', '')}\n` +
                          `💬 "${msg.body}"\n\n` +
                          `⏸️ Bot pausado 3 días.\n` +
                          `👆 https://wa.me/${msg.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(numeroAdmin, aviso);
       }
  }
}

export const controlHumano = new ControlHumano();
