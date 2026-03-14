import fs from 'fs';
import path from 'path';
import whatsappClient from './whatsappClient.js';
import antiBan from './antiBan.js';
import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';
import { atomicWriteFileSync } from '../utils/fileUtils.js';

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
      log.error('Error cargando configuración de reenvío', error);
    }
  }

  guardarConfiguracion() {
    try {
      atomicWriteFileSync(DATA_FILE, JSON.stringify(this.config, null, 2));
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

  async procesarMensaje(mensaje) {
    // Check if reenvio is active and message is from source channel
    if (!this.config.activo) return;
    if (mensaje.from !== this.config.canalOrigenId) return;

    log.info(`Nuevo mensaje detectado en canal: ${this.config.canalOrigenNombre}`);
    this.colaMensajes.push(mensaje);

    if (!this.procesando) {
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
    log.info(`Mensaje: ${mensaje.body ? mensaje.body.substring(0, 50) + '...' : '[Media]'}`);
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
        let exito = false;
        if (mensaje.hasMedia) {
            const media = await whatsappClient.descargarMedia(mensaje);
            if (media) {
                exito = await whatsappClient.enviarMedia(grupo.id, media, mensaje.body || '');
            } else {
                exito = await whatsappClient.reenviarMensaje(mensaje, grupo.id);
            }
        } else {
            exito = await whatsappClient.reenviarMensaje(mensaje, grupo.id);
        }

        if (exito) {
            enviados++;
            estadisticas.registrarReenvio(true);
        } else {
            errores++;
            estadisticas.registrarReenvio(false);
        }

        log.reenvio(this.config.canalOrigenNombre, grupo.nombre, exito);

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

export default new ReenvioManager();
