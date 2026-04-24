import cron from 'node-cron';
import { ENV } from '../utils/env.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import log from '../utils/logger.js';

class Reportes {
  constructor() {
    this.iniciarProgramacion();
  }

  iniciarProgramacion() {
    const hora = ENV.horarios.horaReporte;
    const minuto = ENV.horarios.minutoReporte;

    log.info(`Reporte diario programado para las ${hora}:${minuto}`);

    // Schedule based on system time, but we should Ideally use timeZone if supported by cron
    const cronStr = `${minuto} ${hora} * * *`;

    cron.schedule(cronStr, async () => {
      if (!ENV.admin.numero || !whatsappClient.estaConectado()) return;
      await this.enviarReporte(`${ENV.admin.numero}@c.us`);
    }, {
      timezone: ENV.horarios.timezone
    });
  }

  async enviarReporte(destino) {
    const stats = estadisticas.obtenerResumen();
    const hoy = new Date().toLocaleDateString();

    let msg = `📊 *REPORTE DIARIO - ${hoy}*\n\n`;
    msg += `📨 *Mensajes recibidos:* ${stats.mensajesRecibidos}\n`;
    msg += `📤 *Mensajes enviados:* ${stats.mensajesEnviados}\n`;
    msg += `✅ *Reenvíos exitosos:* ${stats.reenviosExitosos}\n`;
    msg += `❌ *Errores:* ${stats.errores}\n\n`;

    msg += `⏱️ *Actividad por hora:*\n`;
    for (const [hora, count] of Object.entries(stats.porHora)) {
        const barra = '█'.repeat(Math.min(count, 15));
        msg += `  ${hora}h: ${barra} ${count}\n`;
    }

    msg += `\n✅ Estado: Activo\n🤖 WhatsApp Bot v1.4.3`;

    await whatsappClient.enviarMensaje(destino, msg);
    log.success('Reporte diario enviado');
  }
}

export default new Reportes();
