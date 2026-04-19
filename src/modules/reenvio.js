import fs from 'fs';
import path from 'path';
import { whatsappClient } from './whatsappClient.js';
import { antiBan } from './antiBan.js';
import log from '../utils/logger.js';
import { estadisticas } from './estadisticas.js';

const DATA_FILE = 'data/reenvio-config.json';

export class ReenvioManager {
  constructor() {
    this.config = {
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: [],
      activo: false
    };

    const dataDir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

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
      log.error('Error cargando configuración de reenvío', error);
    }
  }

  guardarConfiguracion() {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de reenvío', error);
    }
  }

  setConfig(origenId, origenNombre, grupos) {
      this.config.canalOrigenId = origenId;
      this.config.canalOrigenNombre = origenNombre;
      this.config.gruposDestino = grupos;
      this.guardarConfiguracion();
  }

  toggleActivo() {
      this.config.activo = !this.config.activo;
      this.guardarConfiguracion();
      return this.config.activo;
  }

  procesarMensaje(mensaje) {
    // Check if reenvio is active and message is from source channel
    if (!this.config.activo) return;
    if (mensaje.from !== this.config.canalOrigenId) return;

    log.info(`Nuevo mensaje detectado en canal: ${this.config.canalOrigenNombre}`);
    this.colaMensajes.push(mensaje);

    if (!this.procesando) {
        // Fire and forget
        this.procesarCola();
    }
  }

  async procesarCola() {
    if (this.colaMensajes.length === 0) {
        this.procesando = false;
        return;
    }

    this.procesando = true;
    const mensaje = this.colaMensajes.shift();

    log.separador('INICIANDO REENVÍO MASIVO');
    // Hide message content in logs per spec
    let msgType = '[Media]';
    if (mensaje.body && typeof mensaje.body === 'string' && mensaje.body.trim().length > 0) {
        msgType = '[Texto]';
    }
    log.info(`Mensaje: ${msgType}`);
    log.info(`Destinos: ${this.config.gruposDestino.length} grupos`);

    const tiempoEstimado = antiBan.calcularTiempoEstimado(this.config.gruposDestino.length);
    log.info(`Tiempo estimado: ~${Math.ceil(tiempoEstimado / 1000 / 60)} minutos`);

    let enviados = 0;
    let errores = 0;

    for (let i = 0; i < this.config.gruposDestino.length; i++) {
        const grupo = this.config.gruposDestino[i];

        // Anti-ban preparation
        await antiBan.prepararEnvio();

        // Send
        const exito = await whatsappClient.reenviarMensaje(mensaje, grupo.id);

        if (exito) {
            enviados++;
            estadisticas.registrarReenvio(true);
        } else {
            errores++;
            estadisticas.registrarReenvio(false);
        }

        log.reenvio(this.config.canalOrigenNombre, grupo.nombre, exito);

        await antiBan.postEnvio();

        // Waves logic
        if ((i + 1) % antiBan.config.gruposPorOleada === 0 && i < this.config.gruposDestino.length - 1) {
            await antiBan.pausaOleada();
        }
    }

    log.success(`Reenvío completado: ${enviados} ✅, ${errores} ❌`);
    log.separador();

    this.procesarCola();
  }
}

export const reenvioManager = new ReenvioManager();
