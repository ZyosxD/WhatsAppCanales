import fs from 'fs';
import log from '../utils/logger.js';

const DATA_FILE = 'data/alertas.json';

class AlertasAdmin {
  constructor() {
    this.config = {
        activo: true,
        palabrasUrgentes: [
            'urgente', 'emergencia', 'ayuda urgente', 'socorro',
            'me van a deportar', 'detenido', 'hospital'
        ],
        palabrasImportantes: [
            'problema', 'queja', 'reclamo', 'molesto',
            'no funciona', 'mal servicio', 'reembolso'
        ],
        palabrasOportunidad: [
            'quiero contratar', 'me interesa', 'cuanto cuesta',
            'precio', 'cotizacion', 'presupuesto'
        ]
    };
    this.alertasHoy = [];
    this.cargarConfiguracion();
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        const json = JSON.parse(data);
        this.config = json.config || this.config;
      }
    } catch (error) {
      log.error('Error cargando configuración de alertas', error);
    }
  }

  guardarConfiguracion() {
      try {
          if (!fs.existsSync('data')) {
              fs.mkdirSync('data', { recursive: true });
          }
          fs.writeFileSync(DATA_FILE, JSON.stringify({ config: this.config }, null, 2));
      } catch (error) {
          log.error('Error guardando alertas', error);
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!this.config.activo || typeof mensaje.body !== 'string') return null;

      const body = mensaje.body.toLowerCase();

      // Sequential priority checks: urgente > oportunidad > importante

      const esUrgente = this.config.palabrasUrgentes.some(p => body.includes(p.toLowerCase()));
      if (esUrgente) {
          const matchedKeyword = this.config.palabrasUrgentes.find(p => body.includes(p.toLowerCase()));
          // System predefined trigger keyword is not redacted
          log.warn(`Alerta URGENTE de ${log.redact(mensaje.from)} por palabra: "${matchedKeyword}"`);
          this.alertasHoy.push({ tipo: 'urgente', from: mensaje.from, body: mensaje.body, time: new Date() });
          return { tipo: 'urgente' };
      }

      const esOportunidad = this.config.palabrasOportunidad.some(p => body.includes(p.toLowerCase()));
      if (esOportunidad) {
          const matchedKeyword = this.config.palabrasOportunidad.find(p => body.includes(p.toLowerCase()));
          log.info(`Oportunidad detectada de ${log.redact(mensaje.from)} por palabra: "${matchedKeyword}"`);
          this.alertasHoy.push({ tipo: 'oportunidad', from: mensaje.from, body: mensaje.body, time: new Date() });
          return { tipo: 'oportunidad' };
      }

      const esImportante = this.config.palabrasImportantes.some(p => body.includes(p.toLowerCase()));
      if (esImportante) {
          const matchedKeyword = this.config.palabrasImportantes.find(p => body.includes(p.toLowerCase()));
          log.info(`Mensaje IMPORTANTE de ${log.redact(mensaje.from)} por palabra: "${matchedKeyword}"`);
          this.alertasHoy.push({ tipo: 'importante', from: mensaje.from, body: mensaje.body, time: new Date() });
          return { tipo: 'importante' };
      }

      return null;
  }

  limpiarAlertasDiarias() {
      this.alertasHoy = [];
  }
}

export default new AlertasAdmin();