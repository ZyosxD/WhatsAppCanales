import cron from 'node-cron';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import { ENV } from '../utils/env.js';

class ReportesManager {
  constructor() {
    this.iniciarCron();
  }

  iniciarCron() {
    if (!ENV.admin.numero || !ENV.horarios.timezone) return;

    const hora = ENV.horarios.horaReporte;
    const minuto = ENV.horarios.minutoReporte;

    // Config: "0 22 * * *"
    const cronStr = `${minuto} ${hora} * * *`;

    try {
        cron.schedule(cronStr, () => {
            this.enviarReporteDiario();
        }, {
            timezone: ENV.horarios.timezone
        });
        log.info(`Reporte diario programado para las ${hora}:${minuto < 10 ? '0'+minuto : minuto} (${ENV.horarios.timezone})`);
    } catch(err) {
        log.error('Error iniciando cron de reportes', err);
    }
  }

  generarTextoReporte() {
    const stats = estadisticas.datos;
    const date = new Date().toLocaleDateString('es-ES', { timeZone: ENV.horarios.timezone || 'UTC' });

    let txt = `📊 *REPORTE DIARIO - ${date}*\n\n`;
    txt += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
    txt += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
    txt += `🔄 Reenvíos exitosos: ${stats.reenviosExitosos}\n`;
    txt += `❌ Errores: ${stats.errores}\n\n`;

    txt += `✅ Estado: Activo\n`;
    txt += `🤖 WhatsApp Bot v1.4.3\n`;
    return txt;
  }

  async enviarReporteDiario() {
    if (!whatsappClient.estaConectado() || !ENV.admin.numero) return;

    log.info('Generando y enviando reporte diario...');
    const txt = this.generarTextoReporte();
    const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;

    await whatsappClient.enviarMensaje(numeroAdmin, txt);
  }
}

export default new ReportesManager();