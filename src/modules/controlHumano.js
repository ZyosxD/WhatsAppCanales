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

    this.colaEscritura = Promise.resolve();
    this.datosPendientes = false;

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(data);
        this.config = json.config || this.config;
        this.contactosEnPausa = json.contactosEnPausa || {};
      }
    } catch (error) {
      log.error('Error cargando control humano', error);
    }
  }

  async guardarDatos() {
    this.datosPendientes = true;
    this.colaEscritura = this.colaEscritura.then(() => {
        if (!this.datosPendientes) return;
        this.datosPendientes = false;
        return new Promise((resolve) => {
             fs.writeFile(DATA_FILE, JSON.stringify({
                  config: this.config,
                  contactosEnPausa: this.contactosEnPausa
             }, null, 2), (err) => {
                  if (err) log.error('Error guardando control humano', err);
                  resolve();
             });
        });
    }).catch(err => {
         log.error('Error en colaEscritura controlHumano', err);
    });
    return this.colaEscritura;
  }

  estaEnPausa(from) {
      const pausa = this.contactosEnPausa[from];
      if (!pausa) return false;

      const hasta = new Date(pausa.hasta);
      if (new Date() > hasta) {
          delete this.contactosEnPausa[from];
          // Background task without awaiting
          this.guardarDatos().catch(e => log.error(e));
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
      if (!contacto) {
          contacto = await mensaje.getContact();
      }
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

  reactivarContacto(from) {
      if (this.contactosEnPausa[from]) {
          delete this.contactosEnPausa[from];
          this.guardarDatos();
          return true;
      }
      return false;
  }

  extenderPausa(from, diasExtra) {
      const pausa = this.contactosEnPausa[from];
      if (pausa) {
          const hasta = new Date(pausa.hasta);
          hasta.setDate(hasta.getDate() + diasExtra);
          pausa.hasta = hasta.toISOString();
          pausa.diasPausa += diasExtra;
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
}

export default new ControlHumano();