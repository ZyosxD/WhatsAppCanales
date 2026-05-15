import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/control-humano.json';

class ControlHumano {
  constructor() {
    this.config = {
      diasPausaDefault: 7,
      notificarInstantaneo: true,
      incluirLinkDirecto: true
    };
    this.contactosEnPausa = {};

    // Write queue to prevent overlapping synchronous writes
    this.colaEscritura = Promise.resolve();
    this.datosPendientes = false;

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(data);
        this.config = json.config || this.config;
        this.contactosEnPausa = json.contactosEnPausa || {};
      } else {
        if (!fs.existsSync('data')) {
            fs.mkdirSync('data', { recursive: true });
        }
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }
  }

  async guardarDatos() {
      this.datosPendientes = true;
      this.colaEscritura = this.colaEscritura.then(async () => {
          if (!this.datosPendientes) return;
          try {
              fs.writeFileSync(DATA_FILE, JSON.stringify({
                  config: this.config,
                  contactosEnPausa: this.contactosEnPausa
              }, null, 2));
              this.datosPendientes = false;
          } catch (error) {
              log.error('Error guardando control humano', error);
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
          // Trigger save in background without awaiting to avoid blocking main loop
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

  async notificarNuevoLead(lead) {
      await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`);

      if (this.config.notificarInstantaneo && ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          // Admin notification avoids log.redact so the admin actually sees the real info
          const mensaje = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n` +
                          `👤 ${lead.contacto.nombre}\n` +
                          `📞 ${lead.contacto.numero}\n` +
                          `📋 Formulario: ${lead.formulario}\n` +
                          `📝 Datos: ${Object.keys(lead.datos).map(k => `${k}: ${lead.datos[k]}`).join(', ')}\n` +
                          `⏸️ Bot pausado ${this.config.diasPausaDefault} días\n` +
                          (this.config.incluirLinkDirecto ? `👆 https://wa.me/${lead.contacto.numero}` : '');

          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
      }
  }

  async notificarMensajeUrgente(mensaje, contacto) {
      if (!contacto && mensaje.getContact) {
          contacto = await mensaje.getContact();
      }
      const nombreContacto = contacto?.pushname || 'Desconocido';

      await this.pausarContacto(mensaje.from, nombreContacto, 'Mensaje Urgente', 3);
       if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            // Admin notification avoids log.redact
            const aviso = `🚨 *ALERTA URGENTE*\n\n` +
                          `👤 ${nombreContacto}\n` +
                          `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                          `💬 "${mensaje.body}"\n\n` +
                          `⏸️ Bot pausado 3 días.\n` +
                          `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(numeroAdmin, aviso);
       }
  }
}

export default new ControlHumano();