import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';
import { atomicWriteFileSync } from '../utils/fileUtils.js';

class ControlHumano {
  constructor(dataFile = 'data/control-humano.json') {
    this.dataFile = dataFile;
    this.config = {
      diasPausaDefault: 7,
      notificarInstantaneo: true,
      incluirLinkDirecto: true
    };
    this.contactosEnPausa = {};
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
    try {
      atomicWriteFileSync(this.dataFile, JSON.stringify({
          config: this.config,
          contactosEnPausa: this.contactosEnPausa
      }, null, 2));
    } catch (error) {
      log.error('Error guardando control humano', error);
    }
  }

  estaEnPausa(from) {
      const pausa = this.contactosEnPausa[from];
      if (!pausa) return false;

      if (Date.now() > pausa.expiraEn) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return false;
      }
      return true;
  }

  async pausarContacto(from, nombre, motivo, dias = null) {
      const diasPausa = dias !== null ? dias : this.config.diasPausaDefault;
      const expiraEn = Date.now() + (diasPausa * 24 * 60 * 60 * 1000);

      this.contactosEnPausa[from] = {
          id: from,
          nombre,
          motivo,
          fechaInicio: new Date().toISOString(),
          expiraEn,
          diasPausa
      };
      this.guardarDatos();
      log.info(`Contacto pausado: ${nombre} (${from}) por ${diasPausa} días.`);
  }

  async reactivarContacto(from) {
      if (this.contactosEnPausa[from]) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return true;
      }
      return false;
  }

  async extenderPausa(from, diasExtra) {
      if (this.contactosEnPausa[from]) {
          this.contactosEnPausa[from].expiraEn += (diasExtra * 24 * 60 * 60 * 1000);
          this.contactosEnPausa[from].diasPausa += diasExtra;
          this.guardarDatos();
          return true;
      }
      return false;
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

  async notificarMensajeUrgente(mensaje, contacto) {
      await this.pausarContacto(mensaje.from, contacto.pushname || 'Desconocido', 'Mensaje Urgente', 3);
       if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            const aviso = `🚨 *ALERTA URGENTE*\n\n` +
                          `👤 ${contacto.pushname || 'Usuario'}\n` +
                          `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                          `💬 "${mensaje.body}"\n\n` +
                          `⏸️ Bot pausado 3 días.\n` +
                          `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(numeroAdmin, aviso);
       }
  }
}

export default new ControlHumano();
