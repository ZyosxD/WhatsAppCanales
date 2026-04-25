import cron from 'node-cron';
import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';
import whatsappClient from './whatsappClient.js';
import { ENV } from '../utils/env.js';
import alertasAdmin from './alertasAdmin.js';
import formulariosLeads from './formulariosLeads.js';

class Reportes {
  constructor() {
    this.iniciarJob();
  }

  iniciarJob() {
    const { horaReporte, minutoReporte, timezone } = ENV.horarios;

    // cron string: "minuto hora * * *"
    const cronStr = `${minutoReporte} ${horaReporte} * * *`;

    cron.schedule(cronStr, () => {
      this.enviarReporteDiario();
    }, {
      scheduled: true,
      timezone: timezone || 'UTC'
    });

    log.info(`Sistema de reportes programado a las ${horaReporte}:${minutoReporte.toString().padStart(2, '0')} (${timezone})`);
  }

  async enviarReporteDiario() {
      if (!ENV.admin.numero) {
          log.warn('No se puede enviar reporte diario: ADMIN_NUMERO no configurado');
          return;
      }

      if (!whatsappClient.estaConectado()) {
          log.error('No se pudo enviar reporte: Cliente desconectado');
          return;
      }

      log.info('Generando reporte diario...');
      const stats = estadisticas.obtenerResumen();
      const fecha = new Date().toLocaleDateString('es-ES', {
          day: 'numeric', month: 'short', year: 'numeric',
          timeZone: ENV.horarios.timezone
      });

      let texto = `📊 *REPORTE DIARIO* - ${fecha}\n\n`;
      texto += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
      texto += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
      texto += `👥 Leads capturados: ${formulariosLeads.leads ? formulariosLeads.leads.length : 0}\n`;
      texto += `✅ Reenvíos exitosos: ${stats.reenviosExitosos}\n`;
      texto += `❌ Errores: ${stats.errores}\n\n`;

      texto += `⏱️ *Actividad por hora:*\n`;
      const horasObj = stats.porHora || {};
      for (let i = 0; i < 24; i++) {
          const count = horasObj[i] || 0;
          if (count > 0) {
              const barra = '█'.repeat(Math.min(Math.ceil(count / 5), 15));
              texto += `  ${i}h: ${barra} ${count}\n`;
          }
      }

      texto += `\n🤖 WhatsApp Bot v1.4.3\n`;
      texto += `✅ Estado: Activo`;

      const exito = await whatsappClient.enviarMensaje(`${ENV.admin.numero}@c.us`, texto);
      if (exito) {
          log.success('Reporte diario enviado al administrador');
      }
  }
}

export default new Reportes();
