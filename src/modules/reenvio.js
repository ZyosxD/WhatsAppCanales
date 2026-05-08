import fs from 'fs';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import antiBan from './antiBan.js';
import estadisticas from './estadisticas.js';

const DATA_FILE = 'data/reenvio-config.json';

class ReenvioManager {
  constructor() {
    this.config = {
      activo: false,
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: []
    };
    this.cola = [];
    this.procesando = false;
    this.cargarConfiguracion();
  }

  cargarConfiguracion() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.config = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando configuración de reenvío', error);
    }
  }

  guardarConfiguracion() {
    try {
      if (!fs.existsSync('data')) {
        fs.mkdirSync('data', { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de reenvío', error);
    }
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo || !this.config.canalOrigenId) return;

    if (mensaje.from === this.config.canalOrigenId) {
      const isMedia = mensaje.hasMedia;
      const desc = isMedia ? '[Media]' : '[Texto]';
      log.info(`Mensaje detectado en origen: ${desc}`);

      this.cola.push(mensaje);

      if (!this.procesando) {
        // Run in background
        this.procesarCola().catch(err => log.error('Error en procesarCola', err));
      }
    }
  }

  async procesarCola() {
    if (this.cola.length === 0) {
      this.procesando = false;
      return;
    }

    this.procesando = true;
    const mensaje = this.cola.shift();

    log.info(`Iniciando reenvío a ${this.config.gruposDestino.length} grupos...`);
    let exitosos = 0;
    let errores = 0;

    for (let i = 0; i < this.config.gruposDestino.length; i++) {
      const destino = this.config.gruposDestino[i];
      await antiBan.prepararEnvio(i, this.config.gruposDestino.length);

      let ok = false;
      if (mensaje.hasMedia) {
        const media = await whatsappClient.descargarMedia(mensaje);
        if (media) {
            ok = await whatsappClient.enviarMedia(destino.id, media, mensaje.body || '');
        } else {
            // fallback if media download failed
            ok = await whatsappClient.reenviarMensaje(mensaje, destino.id);
        }
      } else {
        ok = await whatsappClient.reenviarMensaje(mensaje, destino.id);
      }

      estadisticas.registrarReenvio(ok);
      if (ok) exitosos++;
      else errores++;

      log.reenvio(this.config.canalOrigenNombre || this.config.canalOrigenId, destino.nombre, ok);
      await antiBan.postEnvio();
    }

    log.separador('RESUMEN DE REENVÍO');
    log.success(`Completado: ✅ ${exitosos} enviados, ❌ ${errores} errores`);
    log.separador();

    // Process next if any
    this.procesarCola().catch(err => log.error('Error en siguiente ciclo de procesarCola', err));
  }
}

export default new ReenvioManager();