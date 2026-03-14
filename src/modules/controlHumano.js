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

  setDiasPausa(dias) {
      this.config.diasPausaDefault = dias;
      this.guardarDatos();
  }

  setNotificacionInstantanea(bool) {
      this.config.notificarInstantaneo = bool;
      this.guardarDatos();
  }

  listarContactosEnPausa() {
      return this.contactosEnPausa;
  }

  reactivarContacto(from) {
      if (this.contactosEnPausa[from]) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return true;
      }
      return false;
  }

  extenderPausa(from, diasExtra) {
      if (this.contactosEnPausa[from]) {
          const hasta = new Date(this.contactosEnPausa[from].hasta);
          hasta.setDate(hasta.getDate() + diasExtra);
          this.contactosEnPausa[from].hasta = hasta.toISOString();
          this.contactosEnPausa[from].diasPausa += diasExtra;
          this.guardarDatos();
          return true;
      }
      return false;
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
      this.guardarDatos();
      log.info(`Contacto pausado: ${nombre} (${from}) por ${diasPausa} días.`);
  }

  async notificarNuevoLead(lead) {
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`, this.config.diasPausaDefault);

      if (this.config.notificarInstantaneo && ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          const formData = Object.entries(lead.datos).map(([k, v]) => `  - ${k}: ${v}`).join('\n');
          const mensaje = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n` +
                          `👤 ${lead.contacto.nombre}\n` +
                          `📞 ${lead.contacto.numero}\n` +
                          `📋 Formulario: ${lead.formulario}\n` +
                          `📝 Datos:\n${formData}\n\n` +
                          `⏸️ Bot pausado ${this.config.diasPausaDefault} días\n` +
                          (this.config.incluirLinkDirecto ? `👆 https://wa.me/${lead.contacto.numero}` : '');

          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
      }
  }

  async notificarMensajeUrgente(mensaje, contacto, tipo = 'urgente') {
      const diasPausa = tipo === 'urgente' ? 3 : 0;
      const title = tipo === 'urgente' ? '🚨 *ALERTA URGENTE*' : '💡 *OPORTUNIDAD*';
      if (diasPausa > 0) {
          await this.pausarContacto(mensaje.from, contacto.pushname || 'Desconocido', `Mensaje ${tipo}`, diasPausa);
      }
       if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            let aviso = `${title}\n\n` +
                          `👤 ${contacto.pushname || 'Usuario'}\n` +
                          `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                          `💬 "${mensaje.body}"\n\n`;
            if (diasPausa > 0) {
                aviso += `⏸️ Bot pausado ${diasPausa} días.\n`;
            }
            aviso += `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(numeroAdmin, aviso);
       }
  }
}

export default new ControlHumano();
