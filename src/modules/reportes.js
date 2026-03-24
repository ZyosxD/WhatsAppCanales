import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

class Reportes {
  constructor() {
    this.iniciarCron();
  }

  iniciarCron() {
    const { horaReporte, minutoReporte } = ENV.horarios;
    const cronExpression = `${minutoReporte} ${horaReporte} * * *`;

    cron.schedule(cronExpression, () => {
        this.generarYEnviarReporte();
    });

    log.info(`Reportes programados para las ${horaReporte}:${minutoReporte.toString().padStart(2, '0')}`);
  }

  async generarYEnviarReporte() {
      log.info('Generando reporte diario...');
      const stats = estadisticas.obtenerEstadisticas();

      let reporte = `📊 *REPORTE DIARIO - ${new Date().toLocaleDateString()}*\n\n`;
      reporte += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
      reporte += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
      reporte += `❌ Errores: ${stats.errores}\n`;
      reporte += `🔄 Reenvíos: ${stats.reenviosExitosos}\n`;
      reporte += `🚨 Alertas urgentes: ${stats.alertasUrgentes || 0}\n\n`;

      reporte += `⏱️ *Actividad por hora:*\n`;
      for (const hora in stats.porHora) {
          const count = stats.porHora[hora];
          const bar = '█'.repeat(Math.min(count, 10));
          reporte += `  ${hora}:00 ${bar} ${count}\n`;
      }

      const sessionStart = new Date(stats.sesionInicio);
      const uptimeMs = Date.now() - sessionStart.getTime();
      const uptimeDays = Math.floor(uptimeMs / (1000 * 60 * 60 * 24));
      const uptimeHours = Math.floor((uptimeMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

      reporte += `\n✅ Estado: Activo\n`;
      reporte += `⏳ Uptime: ${uptimeDays}d ${uptimeHours}h\n`;
      reporte += `🤖 WhatsApp Bot v1.4.3`;

      if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
           await whatsappClient.enviarMensaje(numeroAdmin, reporte);
           log.success('Reporte enviado al admin');
      } else {
          log.warn('No se pudo enviar reporte: ADMIN_NUMERO no configurado');
      }
  }
}

export default new Reportes();
