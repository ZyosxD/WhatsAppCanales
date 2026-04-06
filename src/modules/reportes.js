import cron from 'node-cron';
import log from '../utils/logger.js';
import ENV from '../utils/env.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';

class Reportes {
    constructor() {
        this.iniciarCron();
    }

    iniciarCron() {
        if (!ENV.reporte.hora || !ENV.reporte.minuto) return;

        cron.schedule(`${ENV.reporte.minuto} ${ENV.reporte.hora} * * *`, async () => {
            log.info('Generando reporte diario automático...');
            await this.enviarReporte();
        });
    }

    async enviarReporte() {
        if (!ENV.admin.numero || !whatsappClient.estaConectado()) return;

        const dateStr = new Date().toLocaleDateString('es-ES', { timeZone: ENV.horarios.timezone });
        const stats = estadisticas.stats;

        const msUptime = new Date() - new Date(stats.sesionInicio);
        const days = Math.floor(msUptime / (1000 * 60 * 60 * 24));
        const hours = Math.floor((msUptime / (1000 * 60 * 60)) % 24);

        let msg = `📊 *REPORTE DIARIO* - ${dateStr}\n\n`;
        msg += `📨 *Mensajes recibidos:* ${stats.mensajesRecibidos}\n`;
        msg += `📤 *Mensajes enviados:* ${stats.mensajesEnviados}\n`;
        msg += `🚨 *Alertas urgentes:* ${stats.alertas?.urgente || 0}\n`;
        msg += `💡 *Oportunidades:* ${stats.alertas?.oportunidad || 0}\n\n`;

        msg += `⏱️ *Tiempo de actividad:* ${days}d ${hours}h\n`;
        msg += `✅ *Estado:* Activo\n`;
        msg += `🤖 WhatsApp Bot v1.4.3`;

        await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, msg);
        log.success('Reporte diario enviado al administrador.');
    }
}

const reportes = new Reportes();
export default reportes;
