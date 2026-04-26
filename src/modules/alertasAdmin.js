import { log } from '../utils/logger.js';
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
    // Enviar alertas al administrador configurado en .env, formato: numero@c.us
    this.adminId = ENV.admin.numero ? `${ENV.admin.numero}@c.us` : null;
  }

  async procesarMensaje(mensaje, contacto) {
    if (!mensaje || !mensaje.body || typeof mensaje.body !== 'string') return null;

    const bodyLower = mensaje.body.toLowerCase();

    // Urgentes -> controlHumano las maneja y pausa (tipo: urgente)
    if (this.palabrasUrgentes.some(p => bodyLower.includes(p))) {
      return { tipo: 'urgente', palabra: this.palabrasUrgentes.find(p => bodyLower.includes(p)) };
    }

    // Oportunidad -> Notificar (no pausa)
    if (this.palabrasOportunidad.some(p => bodyLower.includes(p))) {
      return { tipo: 'oportunidad', palabra: this.palabrasOportunidad.find(p => bodyLower.includes(p)) };
    }

    // Importante -> Notificar (no pausa)
    if (this.palabrasImportantes.some(p => bodyLower.includes(p))) {
      return { tipo: 'importante', palabra: this.palabrasImportantes.find(p => bodyLower.includes(p)) };
    }

    return null;
  }
}

export const alertasAdmin = new AlertasAdmin();
