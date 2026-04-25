import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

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

    this.cooldowns = new Map();
  }

  estaEnHorarioSilencioso() {
    try {
        const timezone = ENV.horarios.timezone || 'UTC';
        const nowStr = new Date().toLocaleString("en-US", { timeZone: timezone, hour12: false, hour: 'numeric' });
        // Map '24' to '00' for midnight hours
        let hour = parseInt(nowStr);
        if (hour === 24) hour = 0;

        // Silencio de 10 PM a 7 AM
        return hour >= 22 || hour < 7;
    } catch (e) {
        log.error('Error calculando horario silencioso', e);
        return false;
    }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;

      const body = mensaje.body.toLowerCase();
      const from = mensaje.from;

      // Check cooldown (30 mins per user)
      const lastTime = this.cooldowns.get(from);
      if (lastTime && (Date.now() - lastTime < 30 * 60 * 1000)) {
          return null;
      }

      // Check categories sequentially
      let tipo = null;

      // 1. Urgentes
      const esUrgente = this.palabrasUrgentes.filter(p => body.includes(p)).length > 0;
      if (esUrgente) {
          tipo = 'urgente';
      } else {
          // 2. Oportunidades
          const esOportunidad = this.palabrasOportunidad.filter(p => body.includes(p)).length > 0;
          if (esOportunidad) {
              tipo = 'oportunidad';
          } else {
              // 3. Importantes
              const esImportante = this.palabrasImportantes.filter(p => body.includes(p)).length > 0;
              if (esImportante) {
                  tipo = 'importante';
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada: ${tipo} de ${log.redact(from)}`);
          this.cooldowns.set(from, Date.now());

          return {
              tipo,
              mensaje: mensaje.body,
              contacto: contacto ? contacto.name || contacto.pushname : 'Desconocido',
              numero: from.replace('@c.us', '')
          };
      }

      return null;
  }
}

export default new AlertasAdmin();
