import cron from 'node-cron';
import { ENV } from '../utils/env.js';
import { log } from '../utils/logger.js';
import { whatsappClient } from './whatsappClient.js';
import { estadisticas } from './estadisticas.js';
import { formulariosLeads } from './formulariosLeads.js';

class Reportes {
  constructor() {
    this.cronJob = null;
    this.configurar();
  }

  configurar() {
    if (!ENV.horarios.timezone) {
      log.warn('No se configurarán reportes automáticos: TIMEZONE falta.');
      return;
    }

    const cronExpr = `${ENV.reportes.minuto} ${ENV.reportes.hora} * * *`;

    try {
        this.cronJob = cron.schedule(cronExpr, () => {
            log.info('Generando reporte automático...');
            this.enviarReporte();
        }, {
            timezone: ENV.horarios.timezone
        });
        log.info(`Reportes programados para las ${ENV.reportes.hora}:${ENV.reportes.minuto.toString().padStart(2, '0')} (${ENV.horarios.timezone})`);
    } catch (error) {
        log.error('Error configurando cron de reportes', error);
    }
  }

  async enviarReporte() {
      const adminId = ENV.admin.numero ? `${ENV.admin.numero}@c.us` : null;

      if (!adminId) {
          log.warn('No se puede enviar el reporte: ADMIN_NUMERO no está configurado.');
          return;
      }
      if (!whatsappClient.estaConectado()) {
          log.warn('No se puede enviar el reporte: WhatsApp no está conectado.');
          return;
      }

      const stats = estadisticas.obtenerResumen();
      const numLeads = formulariosLeads.leads.length;
      const fecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(new Date());

      // Simple graph
      let actHora = '';
      for (const [hora, cont] of Object.entries(stats.porHora)) {
          const blocks = '█'.repeat(Math.min(cont / 5, 20)) || '▏';
          actHora += `  ${hora}h: ${blocks} ${cont}\n`;
      }
      if (!actHora) actHora = '  Sin actividad registrada hoy.\n';

      const mensaje = `📊 *REPORTE DIARIO* - ${fecha}

📨 Mensajes recibidos: ${stats.mensajesRecibidos}
📤 Mensajes enviados: ${stats.mensajesEnviados}
👥 Leads capturados: ${numLeads}
🚨 Errores registrados: ${stats.errores}

⏱️ Actividad por hora:
${actHora}
✅ Estado: Activo
🤖 WhatsApp Bot v1.4.3`;

      try {
          await whatsappClient.enviarMensaje(adminId, mensaje);
          log.success('Reporte diario enviado al administrador.');
      } catch (error) {
          log.error('Error enviando el reporte diario', error);
      }
  }
}

export const reportes = new Reportes();
