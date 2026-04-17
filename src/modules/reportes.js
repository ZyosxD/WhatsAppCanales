import cron from 'node-cron';
import { ENV } from '../utils/env.js';
import { log } from '../utils/logger.js';
import { estadisticas } from './estadisticas.js';

class Reportes {
  constructor() {
    this.cronTask = null;
  }

  iniciar(whatsappClient, adminNumber) {
    if (!adminNumber) {
      log.warn('No hay número de admin configurado. No se enviarán reportes automáticos.');
      return;
    }

    const { hora, minuto } = ENV.reportes;

    // cron time format: "minute hour * * *"
    const cronStr = `${minuto} ${hora} * * *`;

    this.cronTask = cron.schedule(cronStr, async () => {
      log.info('Generando reporte diario automático...');
      const reporte = this.generarReporteTexto();
      const adminId = adminNumber.includes('@') ? adminNumber : `${adminNumber}@c.us`;
      await whatsappClient.enviarMensaje(adminId, reporte);
      log.success('Reporte diario enviado al administrador');
    }, {
      timezone: ENV.horarios.timezone
    });

    log.info(`Reportes programados para las ${hora}:${minuto.toString().padStart(2, '0')} (${ENV.horarios.timezone})`);
  }

  detener() {
    if (this.cronTask) {
      this.cronTask.stop();
    }
  }

  generarReporteTexto() {
    const stats = estadisticas.obtenerEstadisticas();

    const hoy = new Date();
    const fDate = new Intl.DateTimeFormat('es-ES', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: ENV.horarios.timezone
    }).format(hoy);

    // Calculate Uptime (days/hours relative to session start time)
    const sessionStart = new Date(stats.sesionInicio);
    const uptimeMs = hoy.getTime() - sessionStart.getTime();
    const days = Math.floor(uptimeMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((uptimeMs / (1000 * 60 * 60)) % 24);

    let reporte = `📊 *REPORTE DIARIO - ${fDate}*\n\n`;
    reporte += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
    reporte += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
    // We assume leads and urgentes counts are part of form/alerts and will add placeholder logic or query them.
    // For now we map what stats has.
    reporte += `🔄 Reenvíos exitosos: ${stats.reenviosExitosos}\n`;
    reporte += `❌ Errores: ${stats.errores}\n\n`;

    reporte += `⏱️ *Actividad por hora:*\n`;

    Object.entries(stats.porHora).sort(([a], [b]) => Number(a) - Number(b)).forEach(([hora, count]) => {
      // Create simple block visualization, cap at 10 blocks
      const blocks = '█'.repeat(Math.min(10, Math.ceil(count / 5)));
      reporte += `  ${hora} H: ${blocks} ${count}\n`;
    });

    reporte += `\n✅ Estado: Activo\n`;
    reporte += `⏳ Uptime: ${days}d ${hours}h\n`;
    reporte += `🤖 WhatsApp Bot v1.4.3`;

    return reporte;
  }
}

export const reportes = new Reportes();
