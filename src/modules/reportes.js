import cron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import { ENV } from '../utils/env.js';
import log from '../utils/logger.js';
import fs from 'fs';

class ReportesDiarios {
  constructor() {
    this.iniciarProgramacion();
  }

  iniciarProgramacion() {
    if (!ENV.admin.numero || !ENV.horarios.timezone) {
      log.warn('Reportes diarios desactivados: Falta ADMIN_NUMERO o TIMEZONE.');
      return;
    }

    const min = ENV.horarios.minutoReporte;
    const hr = ENV.horarios.horaReporte;

    log.info(`Programando reporte diario para las ${hr}:${min} (${ENV.horarios.timezone})`);

    // node-cron syntax: min hr * * *
    cron.schedule(`${min} ${hr} * * *`, async () => {
      await this.enviarReporte();
    }, {
      scheduled: true,
      timezone: ENV.horarios.timezone
    });
  }

  calcularUptime() {
      const stats = estadisticas.obtenerEstadisticas();
      const inicio = new Date(stats.sesionInicio);
      const ahora = new Date();

      const diffMs = ahora - inicio;
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      return { days, hours };
  }

  async enviarReporte() {
    try {
      log.info('Generando reporte diario...');
      const stats = estadisticas.obtenerEstadisticas();
      const uptime = this.calcularUptime();

      const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;

      let graph = '';
      const porHora = stats.porHora || {};
      Object.keys(porHora).sort((a,b) => parseInt(a) - parseInt(b)).forEach(h => {
          const ampm = parseInt(h) >= 12 ? 'PM' : 'AM';
          let hr12 = parseInt(h) % 12;
          if (hr12 === 0) hr12 = 12;
          const label = `${hr12} ${ampm}`;

          const barsCount = Math.min(porHora[h], 20); // Cap visuals
          const bars = '█'.repeat(barsCount);
          graph += `  ${label}: ${bars} ${porHora[h]}\n`;
      });

      const today = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ENV.horarios.timezone });

      const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

      const reporteStr =
`📊 *REPORTE DIARIO* - ${today}

📨 Mensajes recibidos: ${stats.mensajesRecibidos}
📤 Mensajes enviados: ${stats.mensajesEnviados}
❌ Errores: ${stats.errores}
✅ Reenvíos exitosos: ${stats.reenviosExitosos}

⏱️ *Actividad por hora:*
${graph || '  Sin actividad registrada hoy.'}

⏳ Uptime: ${uptime.days} días y ${uptime.hours} horas.
🤖 WhatsApp Bot v${pkg.version}`;

      await whatsappClient.enviarMensaje(numeroAdmin, reporteStr);
      log.success('Reporte diario enviado al administrador.');

    } catch (error) {
      log.error('Error enviando reporte diario', error);
    }
  }
}

export default new ReportesDiarios();
