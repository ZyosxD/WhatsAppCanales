import cron from 'node-cron';
import { whatsappClient } from './whatsappClient.js';
import { estadisticas } from './estadisticas.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

export class Reportes {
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

      const options = { timeZone: ENV.horarios.timezone || 'UTC' };
      const dateStr = new Date().toLocaleDateString('es-ES', options);

      let reporte = `📊 *REPORTE DIARIO - ${dateStr}*\n\n`;
      reporte += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
      reporte += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;

      // Additional requested info
      // Fake leads count for report if we don't import leads module directly, or read from file
      // Instead, we will log stats directly from the alert counts tracked in stats module
      reporte += `🚨 Alertas urgentes: ${stats.alertas.urgente || 0}\n`;
      reporte += `❌ Errores: ${stats.errores}\n`;
      reporte += `🔄 Reenvíos: ${stats.reenviosExitosos}\n\n`;

      reporte += `⏱️ *Actividad por hora:*\n`;
      for (const hora in stats.porHora) {
          const count = stats.porHora[hora];
          const bar = '█'.repeat(Math.min(Math.ceil(count/2), 10)); // Scaled visual
          reporte += `  ${hora}:00 ${bar} ${count}\n`;
      }

      // Calculate uptime based on memory
      const start = new Date(stats.sesionInicio);
      const now = new Date();
      const diffMs = now - start;
      const uptimeDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const uptimeHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

      let uptimeStr = '';
      if (uptimeDays > 0) uptimeStr += `${uptimeDays} días, `;
      uptimeStr += `${uptimeHours} horas`;

      reporte += `\n⏳ Tiempo en línea: ${uptimeStr}`;
      reporte += `\n✅ Estado: Activo\n🤖 WhatsApp Bot v1.4.3`;

      if (ENV.admin.numero) {
           const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
           await whatsappClient.enviarMensaje(numeroAdmin, reporte);
           log.success('Reporte enviado al admin');
      } else {
          log.warn('No se pudo enviar reporte: ADMIN_NUMERO no configurado');
      }
  }
}

export const reportes = new Reportes();
