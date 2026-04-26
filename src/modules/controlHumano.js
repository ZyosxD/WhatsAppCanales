import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';

class ControlHumano {
  constructor(dataFile = path.join(process.cwd(), 'data', 'control-humano.json')) {
    this.dataFile = dataFile;
    this.data = {
      config: {
        diasPausaDefault: 7,
        notificarInstantaneo: true,
        incluirLinkDirecto: true
      },
      contactosEnPausa: {}
    };
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const raw = fs.readFileSync(this.dataFile, 'utf8');
        this.data = JSON.parse(raw);
      } else {
        this._guardarDatosSync();
      }
    } catch (error) {
      log.error('Error cargando control-humano.json', error);
    }
  }

  _guardarDatosSync() {
      try {
        if (!fs.existsSync(path.dirname(this.dataFile))) {
          fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
        }
        fs.writeFileSync(this.dataFile, JSON.stringify(this.data, null, 2));
      } catch (error) {
        log.error('Error guardando control humano (sync)', error);
      }
  }

  async guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(async () => {
          try {
              if (!fs.existsSync(path.dirname(this.dataFile))) {
                  await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
              }
              await fs.promises.writeFile(this.dataFile, JSON.stringify(this.data, null, 2));
          } catch (error) {
              log.error('Error guardando control-humano.json', error);
          }
      });
      return this.colaEscritura;
  }

  estaEnPausa(oderId) {
    const contacto = this.data.contactosEnPausa[oderId];
    if (!contacto) return false;

    const fechaHasta = new Date(contacto.hasta);
    const ahora = new Date();

    if (ahora > fechaHasta) {
      // Expiró, remover
      delete this.data.contactosEnPausa[oderId];
      this.guardarDatos();
      return false;
    }
    return true;
  }

  async pausarContacto(oderId, nombre, telefono, motivo, dias = null) {
    const diasPausa = dias || this.data.config.diasPausaDefault;
    const fechaInicio = new Date();
    const hasta = new Date(fechaInicio);
    hasta.setDate(hasta.getDate() + diasPausa);

    this.data.contactosEnPausa[oderId] = {
      oderId,
      nombre,
      telefono,
      motivo,
      fechaInicio: fechaInicio.toISOString(),
      hasta: hasta.toISOString(),
      diasPausa
    };
    await this.guardarDatos();
    log.info(`Contacto ${log.redact(oderId)} pausado por ${diasPausa} días.`);
  }

  async reactivarContacto(oderId) {
    if (this.data.contactosEnPausa[oderId]) {
      delete this.data.contactosEnPausa[oderId];
      await this.guardarDatos();
      log.info(`Contacto ${log.redact(oderId)} reactivado manualmente.`);
      return true;
    }
    return false;
  }

  async extenderPausa(oderId, diasExtra) {
    const contacto = this.data.contactosEnPausa[oderId];
    if (contacto) {
        const nuevaFechaHasta = new Date(contacto.hasta);
        nuevaFechaHasta.setDate(nuevaFechaHasta.getDate() + diasExtra);
        contacto.hasta = nuevaFechaHasta.toISOString();
        contacto.diasPausa += diasExtra;
        await this.guardarDatos();
        log.info(`Pausa de ${log.redact(oderId)} extendida ${diasExtra} días.`);
        return true;
    }
    return false;
  }

  async notificarNuevoLead(lead) {
      if (!this.data.config.notificarInstantaneo) return;

      const adminId = ENV.admin.numero ? `${ENV.admin.numero}@c.us` : null;
      if (!adminId) {
          log.warn('No se puede notificar nuevo lead: ADMIN_NUMERO no configurado');
          return;
      }

      const link = this.data.config.incluirLinkDirecto ? `\n👆 wa.me/${lead.contacto.numero}` : '';

      const mensajeAdmin = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*
👤 ${lead.datos.nombre || lead.contacto.nombre} - ${lead.contacto.numero}
📋 Formulario: ${lead.formulario}
📝 Datos:
${Object.entries(lead.datos).map(([k, v]) => `  - ${k}: ${v}`).join('\n')}
⏸️ Bot pausado ${this.data.config.diasPausaDefault} días${link}`;

      await whatsappClient.enviarMensaje(adminId, mensajeAdmin);
      await this.pausarContacto(
          lead.contacto.whatsappId,
          lead.contacto.nombre,
          lead.contacto.numero,
          `Lead: ${lead.formulario}`
      );
  }

  async notificarMensajeUrgente(mensaje, contactoObj = null) {
      let contacto = contactoObj;
      if (!contacto) {
          contacto = await mensaje.getContact();
      }

      const numero = contacto.number || mensaje.from.split('@')[0];
      const nombre = contacto.name || contacto.pushname || 'Desconocido';

      const adminId = ENV.admin.numero ? `${ENV.admin.numero}@c.us` : null;
      if (!adminId) return;

      const link = this.data.config.incluirLinkDirecto ? `\n👆 wa.me/${numero}` : '';

      const mensajeAdmin = `🚨 *ALERTA URGENTE*
👤 ${nombre} - ${numero}
💬 Mensaje: "${mensaje.body}"
⏸️ Bot pausado 3 días${link}`;

      await whatsappClient.enviarMensaje(adminId, mensajeAdmin);
      await this.pausarContacto(mensaje.from, nombre, numero, 'Mensaje Urgente', 3);
  }

  listarContactosEnPausa() {
      return Object.values(this.data.contactosEnPausa);
  }

  setDiasPausa(dias) {
      this.data.config.diasPausaDefault = dias;
      this.guardarDatos();
  }

  setNotificacionInstantanea(bool) {
      this.data.config.notificarInstantaneo = bool;
      this.guardarDatos();
  }
}

export const controlHumano = new ControlHumano();
