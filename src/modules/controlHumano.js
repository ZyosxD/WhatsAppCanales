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
      const data = JSON.stringify({
          config: this.config,
          contactosEnPausa: this.contactosEnPausa
      }, null, 2);
      fs.promises.writeFile(this.dataFile, data).catch(error => {
          log.error('Error asíncrono guardando control humano', error);
      });
    } catch (error) {
      log.error('Error síncrono guardando control humano', error);
    }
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

  async pausarContacto(oderId, nombre, tel, motivo, dias = null) {
      const diasPausa = dias || this.config.diasPausaDefault;
      const hasta = new Date();
      hasta.setDate(hasta.getDate() + diasPausa);

      this.contactosEnPausa[oderId] = {
          oderId,
          nombre,
          telefono: tel,
          motivo,
          fechaInicio: new Date().toISOString(),
          hasta: hasta.toISOString(),
          diasPausa
      };
      this.guardarDatos();
      log.info(`Contacto pausado: ${nombre} (${oderId}) por ${diasPausa} días.`);
  }

  async notificarNuevoLead(lead) {
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, lead.contacto.numero, `Lead: ${lead.formulario}`);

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
      await this.pausarContacto(mensaje.from, contacto.pushname || 'Desconocido', mensaje.from.replace('@c.us', ''), 'Mensaje Urgente', 3);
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
