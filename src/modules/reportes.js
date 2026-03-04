import cron from 'node-cron';
import { log } from '../utils/logger.js';
import { estadisticas } from './estadisticas.js';
import { ENV } from '../utils/env.js';
import { whatsappClient } from './whatsappClient.js';
import { formulariosLeads } from './formulariosLeads.js';
import { alertasAdmin } from './alertasAdmin.js';

class Reportes {
  constructor() {
    this.horaReporte = ENV.horarios.horaReporte;
    this.minutoReporte = ENV.horarios.minutoReporte;
  }

  iniciarCron() {
    cron.schedule(`${this.minutoReporte} ${this.horaReporte} * * *`, async () => {
      await this.enviarReporteDiario();
    }, {
      scheduled: true,
      timezone: ENV.horarios.timezone
    });

    log.info(`Reportes diarios programados a las ${this.horaReporte}:${this.minutoReporte < 10 ? '0' : ''}${this.minutoReporte} (${ENV.horarios.timezone})`);
  }

  generarBarraProgreso(valor, max = 50) {
    const longitudMaxima = 20;
    const porcentaje = Math.min((valor / max) * 100, 100);
    const llenos = Math.floor((porcentaje / 100) * longitudMaxima);
    return '█'.repeat(llenos) + '░'.repeat(longitudMaxima - llenos);
  }

  obtenerUptime(sesionInicio) {
    const inicio = new Date(sesionInicio);
    const ahora = new Date();
    const diff = ahora - inicio;

    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    const horas = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutos = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    return `${dias}d ${horas}h ${minutos}m`;
  }

  async enviarReporteDiario() {
    const adminNumero = ENV.admin.numero;
    if (!adminNumero) {
      log.warn('No se puede enviar el reporte: ADMIN_NUMERO no configurado');
      return;
    }

    const datosEstadisticas = estadisticas.obtenerResumen();
    const leads = formulariosLeads.obtenerLeads();
    const leadsNuevosHoy = leads.filter(l => {
      const fechaLead = new Date(l.fechaCaptura);
      const hoy = new Date();
      return fechaLead.getDate() === hoy.getDate() &&
             fechaLead.getMonth() === hoy.getMonth() &&
             fechaLead.getFullYear() === hoy.getFullYear();
    }).length;

    const fechaFormat = new Intl.DateTimeFormat('es-ES', {
      timeZone: ENV.horarios.timezone,
      day: 'numeric', month: 'short', year: 'numeric'
    }).format(new Date());

    let reporte = `📊 *REPORTE DIARIO* - ${fechaFormat}\n\n`;
    reporte += `📨 Mensajes recibidos: ${datosEstadisticas.mensajesRecibidos}\n`;
    reporte += `📤 Mensajes enviados: ${datosEstadisticas.mensajesEnviados}\n`;
    reporte += `🔄 Reenvíos exitosos: ${datosEstadisticas.reenviosExitosos}\n`;
    reporte += `👥 Leads capturados (hoy): ${leadsNuevosHoy}\n`;
    reporte += `🚨 Alertas urgentes: ${datosEstadisticas.alertas?.urgente || 0}\n`;
    reporte += `❌ Errores: ${datosEstadisticas.errores}\n\n`;

    reporte += `⏱️ *Actividad por hora:*\n`;

    // Obtener horas con actividad y ordenarlas
    const horasActivas = Object.keys(datosEstadisticas.porHora)
                               .map(Number)
                               .sort((a, b) => a - b);

    if (horasActivas.length === 0) {
      reporte += `Sin actividad hoy.\n`;
    } else {
      let maxActividad = 0;
      for (const h in datosEstadisticas.porHora) {
        if (datosEstadisticas.porHora[h] > maxActividad) maxActividad = datosEstadisticas.porHora[h];
      }

      for (const hora of horasActivas) {
        const cantidad = datosEstadisticas.porHora[hora];
        const horaAmPm = hora < 12 ? `${hora === 0 ? 12 : hora} AM` : `${hora === 12 ? 12 : hora - 12} PM`;
        reporte += `  ${horaAmPm.padStart(5, ' ')}: ${this.generarBarraProgreso(cantidad, maxActividad)} ${cantidad}\n`;
      }
    }

    reporte += `\n✅ Estado: Activo\n`;
    reporte += `⏱️ Tiempo activo: ${this.obtenerUptime(datosEstadisticas.sesionInicio)}\n`;
    reporte += `🤖 WhatsApp Bot v1.4.3`;

    try {
      await whatsappClient.enviarMensaje(`${adminNumero}@c.us`, reporte);
      log.success('Reporte diario enviado al administrador');
    } catch (error) {
      log.error('Error enviando reporte diario', error);
    }
  }
}

export const reportes = new Reportes();
