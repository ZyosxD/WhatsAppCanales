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
    const hora = ENV.sistema.horaReporte;
    const minuto = ENV.sistema.minutoReporte;
    const tz = ENV.horarios.timezone;

    if (!tz) {
        log.warn('No se puede programar el reporte diario porque TIMEZONE no está configurada.');
        return;
    }

    const cronExp = `${minuto} ${hora} * * *`;
    log.info(`Reporte diario programado para las ${hora}:${minuto} (${tz})`);

    cron.schedule(cronExp, () => {
      this.enviarReporte().catch(e => log.error('Error enviando reporte automático', e.message));
    }, {
      timezone: tz
    });
  }

  calcularUptime() {
    const start = new Date(estadisticas.datos.sesionInicio);
    const now = new Date();
    const diffMs = now - start;

    const diffDays = Math.floor(diffMs / 86400000);
    const diffHrs = Math.floor((diffMs % 86400000) / 3600000);
    const diffMins = Math.round(((diffMs % 86400000) % 3600000) / 60000);

    return `${diffDays}d ${diffHrs}h ${diffMins}m`;
  }

  crearTextoReporte() {
    const d = estadisticas.obtenerResumen();
    const dateOpts = { timeZone: ENV.horarios.timezone, day: 'numeric', month: 'short', year: 'numeric' };
    let dateStr = new Date().toLocaleDateString('es-ES', dateOpts);

    let txt = `📊 *REPORTE DIARIO* - ${dateStr}\n\n`;
    txt += `📨 Mensajes recibidos: ${d.mensajesRecibidos}\n`;
    txt += `📤 Mensajes enviados: ${d.mensajesEnviados}\n`;
    txt += `🚨 Alertas urgentes: ${d.alertas.urgente}\n`;
    txt += `💡 Oportunidades: ${d.alertas.oportunidad}\n\n`;

    txt += `⏱️ *Actividad por hora:*\n`;
    for (const [hora, count] of Object.entries(d.porHora)) {
        // Just a simple visual representation
        const blocks = '█'.repeat(Math.min(count, 10)) + (count > 10 ? '+' : '');
        txt += `  ${hora.padStart(2, '0')}:00: ${blocks} ${count}\n`;
    }

    txt += `\n✅ Estado: Activo\n`;
    txt += `⏱️ Uptime: ${this.calcularUptime()}\n`;
    txt += `🤖 WhatsApp Bot v1.4.3`;

    return txt;
  }

  async enviarReporte() {
    if (!whatsappClient.estaConectado()) {
        log.warn('No se puede enviar el reporte: cliente no conectado.');
        return;
    }

    if (!ENV.admin.numero) {
        log.warn('No se puede enviar el reporte: ADMIN_NUMERO no configurado.');
        return;
    }

    log.info('Generando y enviando reporte diario...');
    const num = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
    const txt = this.crearTextoReporte();

    await whatsappClient.enviarMensaje(num, txt);
    log.success('Reporte diario enviado exitosamente.');
  }
}

export default new Reportes();
