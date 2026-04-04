import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';
import whatsappClient from './whatsappClient.js';
import controlHumano from './controlHumano.js';

class AlertasAdmin {
  constructor() {
    this.palabrasUrgentes = [
      'urgente', 'emergencia', 'ayuda urgente', 'socorro',
      'me van a deportar', 'detenido', 'hospital'
    ];
    this.palabrasImportantes = [
      'problema', 'queja', 'reclamo', 'molesto',
      'no funciona', 'mal servicio', 'reembolso'
    ];
    this.palabrasOportunidad = [
      'quiero contratar', 'me interesa', 'cuanto cuesta',
      'precio', 'cotizacion', 'presupuesto'
    ];
  }

  enHorarioSilencioso() {
      if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin || !ENV.horarios.timezone) return false;
      try {
          const formatter = new Intl.DateTimeFormat('en-US', {
              timeZone: ENV.horarios.timezone,
              hour: '2-digit',
              minute: '2-digit',
              hour12: false
          });
          let timeStr = formatter.format(new Date());
          if (timeStr.startsWith('24:')) {
             timeStr = '00:' + timeStr.split(':')[1];
          }

          const currentMinutes = this._timeToMinutes(timeStr);
          const startMinutes = this._timeToMinutes(ENV.horarios.silencioInicio);
          const endMinutes = this._timeToMinutes(ENV.horarios.silencioFin);

          if (startMinutes <= endMinutes) {
              return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
          } else {
              // Crosses midnight
              return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
          }
      } catch (err) {
          log.error('Error calculando horario silencioso', err);
          return false;
      }
  }

  _timeToMinutes(timeStr) {
      const [h, m] = timeStr.split(':').map(Number);
      return h * 60 + m;
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || typeof mensaje.body !== 'string' || !mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Single-pass checks to avoid redundant traversals
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else {
          const oportunidad = this.palabrasOportunidad.filter(p => body.includes(p));
          if (oportunidad.length > 0) {
              tipo = 'oportunidad';
              palabrasEncontradas = oportunidad;
          } else {
              const importante = this.palabrasImportantes.filter(p => body.includes(p));
              if (importante.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = importante;
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);

          if (tipo === 'oportunidad' && !this.enHorarioSilencioso()) {
              await controlHumano.pausarContacto(mensaje.from, contacto.pushname || 'Desconocido', 'Oportunidad', 0);
              if (ENV.admin.numero) {
                  const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
                  const aviso = `💡 *OPORTUNIDAD DE VENTA*\n\n` +
                                `👤 ${contacto.pushname || 'Usuario'}\n` +
                                `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                                `💬 "${mensaje.body}"\n\n` +
                                `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
                  await whatsappClient.enviarMensaje(numeroAdmin, aviso);
              }
          }
          // Urgente is handled by caller in index.js usually, but we return it
          // Importante is just logged.

          return { tipo, palabras: palabrasEncontradas };
      }

      return null;
  }
}

export default new AlertasAdmin();
