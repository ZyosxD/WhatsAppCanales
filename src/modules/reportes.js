import nodeCron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import alertasAdmin from './alertasAdmin.js';

class Reportes {
    constructor() {
        this.programarReporteDiario();
    }

    programarReporteDiario() {
        const h = ENV.horarios.horaReporte;
        const m = ENV.horarios.minutoReporte;

        const cronStr = `${m} ${h} * * *`;
        const options = ENV.horarios.timezone ? { timezone: ENV.horarios.timezone } : {};

        nodeCron.schedule(cronStr, async () => {
            log.info('Generando reporte diario automático...');
            await this.enviarReporte();
        }, options);
    }

    async enviarReporte() {
        if (!ENV.admin.numero) {
            log.warn('No hay ADMIN_NUMERO configurado, saltando reporte diario.');
            return;
        }

        const stats = estadisticas.datos;
        const hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

        let reporte = `📊 *REPORTE DIARIO - ${hoy}*\n\n`;
        reporte += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
        reporte += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
        reporte += `👥 Leads capturados: ${formulariosLeads.leads.filter(l => l.fechaCaptura.includes(new Date().toISOString().split('T')[0])).length}\n`;
        reporte += `🚨 Alertas urgentes: ${alertasAdmin.alertasHoy.filter(a => a.tipo === 'urgente').length}\n`;
        reporte += `⚠️ Alertas importantes: ${alertasAdmin.alertasHoy.filter(a => a.tipo === 'importante').length}\n`;
        reporte += `💡 Oportunidades: ${alertasAdmin.alertasHoy.filter(a => a.tipo === 'oportunidad').length}\n\n`;

        reporte += `⏱️ *Actividad por hora:*\n`;
        for (const [hora, count] of Object.entries(stats.porHora)) {
            const barras = '█'.repeat(Math.min(count, 15)) + (count > 15 ? '+' : '');
            reporte += `  ${hora}h: ${barras} ${count}\n`;
        }

        reporte += `\n✅ Estado: Activo\n🤖 WhatsApp Bot v1.4.3`;

        const target = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
        await whatsappClient.enviarMensaje(target, reporte);
        log.success('Reporte diario enviado al administrador.');

        // Clean up arrays to prevent memory leak
        alertasAdmin.limpiarAlertasDiarias();
    }
}

export default new Reportes();