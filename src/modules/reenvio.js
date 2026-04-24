import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import antiBan from './antiBan.js';
import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';

const DATA_FILE = 'data/reenvio-config.json';

class ReenvioManager {
  constructor() {
    this.config = {
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: [],
      activo: false
    };
    this.cargarConfiguracion();
    this.colaMensajes = [];
    this.procesando = false;
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.config = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando configuracion de reenvio', error);
    }
  }

  guardarConfiguracion() {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuracion de reenvio', error);
    }
  }

  toggleActivo() {
    this.config.activo = !this.config.activo;
    this.guardarConfiguracion();
    return this.config.activo;
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo) return;

    // Only process if it comes from the configured source channel
    if (mensaje.from !== this.config.canalOrigenId) return;

    this.colaMensajes.push(mensaje);

    if (!this.procesando) {
      this.procesarCola(); // Fire and forget
    }
  }

  async procesarCola() {
    this.procesando = true;
    while (this.colaMensajes.length > 0) {
      const msg = this.colaMensajes.shift();
      const tipoContenido = msg.hasMedia ? '[Media]' : '[Texto]';
      log.info(`Procesando mensaje ${tipoContenido} del canal origen...`);

      let exitosos = 0;
      let fallidos = 0;

      for (const grupo of this.config.gruposDestino) {
        try {
          await antiBan.prepararEnvio();
          const ok = await whatsappClient.reenviarMensaje(msg, grupo.id);
          if (ok) {
            exitosos++;
            estadisticas.registrarReenvio(true);
            log.reenvio(this.config.canalOrigenNombre || this.config.canalOrigenId, grupo.nombre, true);
          } else {
            fallidos++;
            estadisticas.registrarReenvio(false);
            log.reenvio(this.config.canalOrigenNombre || this.config.canalOrigenId, grupo.nombre, false);
          }
          await antiBan.postEnvio();
        } catch (error) {
          fallidos++;
          estadisticas.registrarReenvio(false);
          log.error(`Error reenviando a grupo ${grupo.nombre}`, error);
        }
      }

      log.success(`Resumen de reenvío: ✅ ${exitosos} enviados, ❌ ${fallidos} errores`);
    }
    this.procesando = false;
  }
}

export default new ReenvioManager();
