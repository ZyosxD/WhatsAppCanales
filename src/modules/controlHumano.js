import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';
import ENV from '../utils/env.js';
import whatsappClient from './whatsappClient.js';

class ControlHumano {
    constructor(dataFile = 'data/control-humano.json') {
        this.dataFile = path.resolve(dataFile);
        this.colaEscritura = Promise.resolve();
        this.data = {
            config: {
                diasPausaDefault: 7,
                notificarInstantaneo: true,
                incluirLinkDirecto: true
            },
            contactosEnPausa: {}
        };
        this.cargarDatos();
    }

    async cargarDatos() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const dataStr = await fs.promises.readFile(this.dataFile, 'utf-8');
                this.data = JSON.parse(dataStr);
            }
        } catch (error) {
            log.error('Error al cargar control humano', error);
        }
    }

    async guardarDatos() {
        this.colaEscritura = this.colaEscritura.then(async () => {
            try {
                if (!fs.existsSync(path.dirname(this.dataFile))) {
                    await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
                }
                await fs.promises.writeFile(this.dataFile, JSON.stringify(this.data, null, 2), 'utf-8');
            } catch (error) {
                log.error('Error al guardar control humano', error);
            }
        });
        return this.colaEscritura;
    }

    estaEnPausa(from) {
        const contacto = this.data.contactosEnPausa[from];
        if (!contacto) return false;

        const ahora = new Date();
        const hasta = new Date(contacto.hasta);
        if (ahora > hasta) {
            this.reactivarContacto(from);
            return false;
        }
        return true;
    }

    async pausarContacto(from, nombre, motivo, dias = null) {
        const diasPausa = dias !== null ? dias : this.data.config.diasPausaDefault;
        const fechaInicio = new Date();
        const hasta = new Date();
        hasta.setDate(hasta.getDate() + diasPausa);

        this.data.contactosEnPausa[from] = {
            oderId: from,
            nombre: nombre,
            telefono: from.replace('@c.us', ''),
            motivo: motivo,
            fechaInicio: fechaInicio.toISOString(),
            hasta: hasta.toISOString(),
            diasPausa: diasPausa
        };
        await this.guardarDatos();
        log.info(`Contacto ${from} pausado por ${diasPausa} días. Motivo: ${motivo}`);
    }

    async reactivarContacto(from) {
        if (this.data.contactosEnPausa[from]) {
            delete this.data.contactosEnPausa[from];
            await this.guardarDatos();
            log.info(`Contacto ${from} reactivado.`);
        }
    }

    async extenderPausa(from, diasExtra) {
        const contacto = this.data.contactosEnPausa[from];
        if (contacto) {
            const nuevaFecha = new Date(contacto.hasta);
            nuevaFecha.setDate(nuevaFecha.getDate() + diasExtra);
            contacto.hasta = nuevaFecha.toISOString();
            contacto.diasPausa += diasExtra;
            await this.guardarDatos();
            log.info(`Pausa extendida para ${from} por ${diasExtra} días.`);
        }
    }

    async notificarNuevoLead(lead) {
        await this.pausarContacto(lead.contacto.whatsappId, lead.contacto.nombre, `Lead: ${lead.formulario}`, this.data.config.diasPausaDefault);

        if (this.data.config.notificarInstantaneo && ENV.admin.numero) {
            let msg = `🔔 *NUEVO LEAD - ACCIÓN REQUERIDA*\n\n`;
            msg += `👤 *Nombre:* ${lead.datos.nombre || lead.contacto.nombre}\n`;
            msg += `📞 *Teléfono:* ${lead.contacto.numero}\n`;
            msg += `📋 *Formulario:* ${lead.formulario}\n\n`;
            msg += `📝 *Datos:*\n`;
            for (const [key, val] of Object.entries(lead.datos)) {
                if (key !== 'nombre') msg += `- ${key}: ${val}\n`;
            }
            msg += `\n⏸️ Bot pausado por ${this.data.config.diasPausaDefault} días\n`;
            if (this.data.config.incluirLinkDirecto) {
                msg += `👆 wa.me/${lead.contacto.numero}`;
            }
            await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msg);
        }
    }

    async notificarMensajeUrgente(msg, contactoInfo) {
        await this.pausarContacto(msg.from, contactoInfo?.nombre || 'Desconocido', 'Alerta Urgente', 3);

        if (ENV.admin.numero) {
            let adminMsg = `🚨 *ALERTA URGENTE*\n\n`;
            adminMsg += `Mensaje de: ${contactoInfo?.nombre || msg.from}\n`;
            adminMsg += `"${msg.body}"\n\n`;
            adminMsg += `⏸️ Bot pausado por 3 días para permitir atención humana.\n`;
            adminMsg += `👆 wa.me/${msg.from.replace('@c.us', '')}`;
            await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, adminMsg);
        }
    }

    listarContactosEnPausa() {
        return Object.values(this.data.contactosEnPausa);
    }

    async setDiasPausa(dias) {
        this.data.config.diasPausaDefault = dias;
        await this.guardarDatos();
    }

    async setNotificacionInstantanea(bool) {
        this.data.config.notificarInstantaneo = bool;
        await this.guardarDatos();
    }
}

const controlHumano = new ControlHumano();
export default controlHumano;
