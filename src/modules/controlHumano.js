import fs from 'fs';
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

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(this.dataFile, JSON.stringify({
            config: this.config,
            contactosEnPausa: this.contactosEnPausa
        }, null, 2));
      } catch (error) {
        log.error('Error guardando control humano', error);
      }
    }).catch(err => {
      log.error('Error en cola escritura (controlHumano)', err);
    });
    return this.colaEscritura;
  }

  estaEnPausa(from) {
      const pausa = this.contactosEnPausa[from];
      if (!pausa) return false;

      const hasta = new Date(pausa.hasta);
      const now = new Date();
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
          oderId: from,
          nombre,
          telefono: from.replace('@c.us', ''),
          motivo,
          fechaInicio: new Date().toISOString(),
          hasta: hasta.toISOString(),
          diasPausa
      };
      await this.guardarDatos();
      log.info(`Contacto pausado: ${nombre} (${from}) por ${diasPausa} días.`);
  }

  async reactivarContacto(oderId) {
      if (this.contactosEnPausa[oderId]) {
          delete this.contactosEnPausa[oderId];
          await this.guardarDatos();
          return true;
      }
      return false;
  }

  async extenderPausa(oderId, diasExtra) {
       if (this.contactosEnPausa[oderId]) {
            const hasta = new Date(this.contactosEnPausa[oderId].hasta);
            hasta.setDate(hasta.getDate() + diasExtra);
            this.contactosEnPausa[oderId].hasta = hasta.toISOString();
            this.contactosEnPausa[oderId].diasPausa += diasExtra;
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
                          `📝 Datos: ${Object.entries(lead.datos).map(([k,v]) => `${k}=${v}`).join(', ')}\n` +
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
