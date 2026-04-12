import cron from 'node-cron';
import { log } from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';
import { estadisticas } from './estadisticas.js';

class Reportes {
  constructor() {
    this.cronTask = null;
  }

  inicializar() {
    if (!ENV.admin.numero) {
      log.warn('ADMIN_NUMERO no configurado. Los reportes diarios no se enviarán.');
      return;
    }

    const hora = ENV.reporte.hora || '22';
    const minuto = ENV.reporte.minuto || '0';
    const tz = ENV.horarios.timezone || 'America/Denver';

    try {
      this.cronTask = cron.schedule(`${minuto} ${hora} * * *`, () => {
        this.enviarReporteDiario();
      }, {
        scheduled: true,
        timezone: tz
      });
      log.info(`Reportes automáticos configurados para las ${hora}:${minuto} (${tz})`);
    } catch (err) {
      log.error('Error programando reporte diario (revisar TIMEZONE)', err);
    }
  }

  async generarResumen() {
    const stats = estadisticas.datos;

    // Calcular uptime
    let uptimeStr = 'Desconocido';
    if (stats.sesionInicio) {
        const inicio = new Date(stats.sesionInicio);
        const diffMs = Date.now() - inicio.getTime();
        const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const horas = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        uptimeStr = `${dias}d ${horas}h`;
    }

    let reporte = `📊 *REPORTE DIARIO* 📊\n\n`;
    reporte += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
    reporte += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
    reporte += `🔄 Reenvíos exitosos: ${stats.reenviosExitosos}\n`;
    reporte += `❌ Errores: ${stats.errores}\n\n`;

    reporte += `⏱️ Uptime: ${uptimeStr}\n`;
    reporte += `✅ Estado: Activo\n`;
    reporte += `🤖 WhatsApp Bot v1.4.3\n`;

    return reporte;
  }

  async enviarReporteDiario() {
    log.info('Generando y enviando reporte diario...');
    const adminId = `${ENV.admin.numero}@c.us`;
    const reporte = await this.generarResumen();

    await whatsappClient.enviarMensaje(adminId, reporte);
    log.success('Reporte diario enviado con éxito.');
  }
}

export const reportes = new Reportes();
