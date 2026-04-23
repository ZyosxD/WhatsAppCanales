import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';

class Reportes {
  constructor() {
    this.iniciarProgramacion();
  }

  iniciarProgramacion() {
    const hora = ENV.horarios.horaReporte || 22;
    const minuto = ENV.horarios.minutoReporte || 0;

    cron.schedule(`${minuto} ${hora} * * *`, async () => {
      await this.generarYEnviarReporte();
    });
    log.info(`Reportes programados para las ${hora}:${minuto === 0 ? '00' : minuto}`);
  }

  async generarYEnviarReporte() {
      const stats = estadisticas.obtenerEstadisticas();
      const fecha = new Date().toLocaleDateString();

      let mensaje = `📊 *REPORTE DIARIO - ${fecha}*\n\n`;
      mensaje += `📨 Mensajes recibidos: ${stats.mensajesRecibidos}\n`;
      mensaje += `📤 Mensajes enviados: ${stats.mensajesEnviados}\n`;
      mensaje += `✅ Reenvíos exitosos: ${stats.reenviosExitosos}\n`;
      mensaje += `❌ Errores: ${stats.errores}\n\n`;

      mensaje += `⏱️ *Actividad por hora:*\n`;
      for (const hora in stats.porHora) {
          const barras = '█'.repeat(Math.min(stats.porHora[hora], 10));
          mensaje += `${hora}:00 ${barras} ${stats.porHora[hora]}\n`;
      }

      mensaje += `\n✅ Estado: Activo\n`;
      mensaje += `🤖 WhatsApp Bot v1.4.3`;

      if (ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          await whatsappClient.enviarMensaje(numeroAdmin, mensaje);
          log.success('Reporte diario enviado al administrador');
      } else {
          log.warn('No se pudo enviar el reporte, número de admin no configurado');
      }
  }
}

export default new Reportes();
