import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/control-humano.json';

class ControlHumano {
  constructor(dataFile = DATA_FILE) {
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
      if (!fs.existsSync('data')) {
          fs.mkdirSync('data');
      }
      if (fs.existsSync(this.dataFile)) {
        const data = fs.readFileSync(this.dataFile, 'utf8');
        if (data.trim()) {
            const json = JSON.parse(data);
            this.config = json.config || this.config;
            this.contactosEnPausa = json.contactosEnPausa || {};
        }
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }
  }

  guardarDatos() {
    try {
      this.colaEscritura = (this.colaEscritura || Promise.resolve()).then(async () => {
         await fs.promises.writeFile(this.dataFile, JSON.stringify({
            config: this.config,
            contactosEnPausa: this.contactosEnPausa
         }, null, 2));
      });
    } catch (error) {
      log.error('Error guardando control humano', error);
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

  async pausarContacto(from, nombre, motivo, dias = null) {
      const diasPausa = dias || this.config.diasPausaDefault;
      const hasta = new Date();
      hasta.setDate(hasta.getDate() + diasPausa);

      this.contactosEnPausa[from] = {
          id: from,
          nombre,
          telefono: from.replace(/\D/g, ''),
          motivo,
          fechaInicio: new Date().toISOString(),
          hasta: hasta.toISOString(),
          diasPausa
      };
      this.guardarDatos();
      log.info(`Contacto pausado: ${log.redact(nombre)} (${log.redact(from)}) por ${diasPausa} días.`);
  }

  reactivarContacto(from) {
      if (this.contactosEnPausa[from]) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
      }
  }

  extenderPausa(from, diasExtra) {
      if (this.contactosEnPausa[from]) {
          const hasta = new Date(this.contactosEnPausa[from].hasta);
          hasta.setDate(hasta.getDate() + diasExtra);
          this.contactosEnPausa[from].hasta = hasta.toISOString();
          this.contactosEnPausa[from].diasPausa += diasExtra;
          this.guardarDatos();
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

  async notificarNuevoLead(lead) {
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`);

      if (this.config.notificarInstantaneo && ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;

          let datosFormulario = '';
          for (const [key, val] of Object.entries(lead.datos)) {
              datosFormulario += `  - ${key}: ${val}\n`;
          }

          const mensaje = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n` +
                          `👤 ${lead.contacto.nombre}\n` +
                          `📞 ${lead.contacto.numero}\n` +
                          `📋 Formulario: ${lead.formulario}\n` +
                          `📝 Datos:\n${datosFormulario}` +
                          `⏸️ Bot pausado ${this.config.diasPausaDefault} días\n` +
                          (this.config.incluirLinkDirecto ? `👆 https://wa.me/${lead.contacto.numero}` : '');

          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
      }
  }

  async notificarMensajeUrgente(msg) {
      let nombre = 'Desconocido';
      try {
          const contacto = await msg.getContact();
          if (contacto && contacto.pushname) {
              nombre = contacto.pushname;
          }
      } catch (e) {
          log.error('Error getting contact for urgent message', e);
      }

      await this.pausarContacto(msg.from, nombre, 'Mensaje Urgente', 3);
       if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            const aviso = `🚨 *ALERTA URGENTE*\n\n` +
                          `👤 ${nombre}\n` +
                          `📞 ${msg.from.replace('@c.us', '')}\n` +
                          `💬 "${msg.body}"\n\n` +
                          `⏸️ Bot pausado 3 días.\n` +
                          `👆 https://wa.me/${msg.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(numeroAdmin, aviso);
       }
  }
}

export default new ControlHumano();
