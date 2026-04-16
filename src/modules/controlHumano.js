import fs from 'fs';
import path from 'path';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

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

    const dir = path.dirname(this.dataFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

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
      log.error('Error cargando control humano', error.message);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
        try {
            await fs.promises.writeFile(this.dataFile, JSON.stringify({
                config: this.config,
                contactosEnPausa: this.contactosEnPausa
            }, null, 2));
        } catch (error) {
            log.error('Error guardando control humano', error.message);
        }
    });
    return this.colaEscritura;
  }

  estaEnPausa(from) {
      const pausa = this.contactosEnPausa[from];
      if (!pausa) return false;

      const hasta = new Date(pausa.hasta);
      if (new Date() > hasta) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return false;
      }
      return true;
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
      const diasPausa = dias || this.config.diasPausaDefault;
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

  async notificarNuevoLead(lead) {
      // Memory requirement: notificarNuevoLead async signature
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`);

      if (this.config.notificarInstantaneo && ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          const numShort = lead.contacto.numero;
          const mensaje = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n` +
                          `👤 ${lead.contacto.nombre}\n` +
                          `📞 ${numShort}\n` +
                          `📋 Formulario: ${lead.formulario}\n` +
                          `⏸️ Bot pausado ${this.config.diasPausaDefault} días\n` +
                          (this.config.incluirLinkDirecto ? `👆 https://wa.me/${numShort}` : '');

          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
      }
  }

  async notificarMensajeUrgente(msg) {
      const from = msg.from;
      let pushname = 'Desconocido';

      try {
          const contacto = await msg.getContact();
          pushname = contacto.pushname || pushname;
      } catch (e) {
          // ignore error fetching contact
      }

      await this.pausarContacto(from, pushname, 'Mensaje Urgente', 3);

      if (ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          const numShort = from.replace('@c.us', '');
          const aviso = `🚨 *ALERTA URGENTE*\n\n` +
                        `👤 ${pushname}\n` +
                        `📞 ${numShort}\n` +
                        `💬 "${msg.body}"\n\n` +
                        `⏸️ Bot pausado 3 días.\n` +
                        `👆 https://wa.me/${numShort}`;
          await whatsappClient.enviarMensaje(numeroAdmin, aviso);
      }
  }

  listarContactosEnPausa() {
      return Object.values(this.contactosEnPausa);
  }

  setDiasPausa(dias) {
      this.config.diasPausaDefault = dias;
      this.guardarDatos();
  }

  setNotificacionInstantanea(bool) {
      this.config.notificarInstantaneo = bool;
      this.guardarDatos();
  }
}

export default new ControlHumano();
