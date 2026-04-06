import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';
import controlHumano from './controlHumano.js';
import ENV from '../utils/env.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';

class AlertasAdmin {
    constructor() {
        this.palabrasUrgentes = ['urgente', 'emergencia', 'ayuda urgente', 'socorro', 'me van a deportar', 'detenido', 'hospital'];
        this.palabrasImportantes = ['problema', 'queja', 'reclamo', 'molesto', 'no funciona', 'mal servicio', 'reembolso'];
        this.palabrasOportunidad = ['quiero contratar', 'me interesa', 'cuanto cuesta', 'precio', 'cotizacion', 'presupuesto'];
        // Remove trailing Z if needed, logic is implemented where it applies
    }

    enHorarioSilencioso() {
        if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin) return false;

        const formatterOpts = { timeZone: ENV.horarios.timezone, hour: 'numeric', minute: 'numeric', hour12: false };
        const formatter = new Intl.DateTimeFormat('en-US', formatterOpts);
        const timeStr = formatter.format(new Date());

        let [currentH, currentM] = timeStr.split(':').map(Number);
        if (currentH === 24) currentH = 0;

        let [startH, startM] = ENV.horarios.silencioInicio.split(':').map(Number);
        let [endH, endM] = ENV.horarios.silencioFin.split(':').map(Number);
        if (startH === 24) startH = 0;
        if (endH === 24) endH = 0;

        const currentMins = currentH * 60 + currentM;
        const startMins = startH * 60 + startM;
        const endMins = endH * 60 + endM;

        if (startMins < endMins) {
            return currentMins >= startMins && currentMins < endMins;
        } else {
            // crosses midnight
            return currentMins >= startMins || currentMins < endMins;
        }
    }

    async procesarMensaje(mensaje, contactoInfo) {
        if (!mensaje || typeof mensaje.body !== 'string' || mensaje.body.trim() === '') return null;

        const text = mensaje.body.toLowerCase();

        // 1. Urgente (triggers immediate pause 3-day)
        const isUrgente = this.palabrasUrgentes.filter(p => text.includes(p)).length > 0;
        if (isUrgente) {
            await estadisticas.registrarAlerta('urgente');
            if (!this.enHorarioSilencioso()) {
                await controlHumano.notificarMensajeUrgente(mensaje, contactoInfo);
            }
            return { tipo: 'urgente' };
        }

        // 2. Oportunidad (triggers 0-day pause/notify depending on logic, let's say just notify for now)
        const isOportunidad = this.palabrasOportunidad.filter(p => text.includes(p)).length > 0;
        if (isOportunidad) {
            await estadisticas.registrarAlerta('oportunidad');
            if (!this.enHorarioSilencioso() && ENV.admin.numero) {
                const adminMsg = `💡 *NUEVA OPORTUNIDAD*\n\nDe: ${contactoInfo?.nombre || mensaje.from}\nMensaje: "${mensaje.body}"\n👆 wa.me/${mensaje.from.replace('@c.us', '')}`;
                await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, adminMsg);
                await controlHumano.pausarContacto(mensaje.from, contactoInfo?.nombre || 'Desconocido', 'Oportunidad Detectada', 0);
            }
            return { tipo: 'oportunidad' };
        }

        // 3. Importante (logged only)
        const isImportante = this.palabrasImportantes.filter(p => text.includes(p)).length > 0;
        if (isImportante) {
            await estadisticas.registrarAlerta('importante');
            log.info(`Mensaje importante detectado de ${mensaje.from}`);
            return { tipo: 'importante' };
        }

        return null;
    }
}

const alertasAdmin = new AlertasAdmin();
export default alertasAdmin;
