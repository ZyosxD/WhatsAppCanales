import fs from 'fs';
import path from 'path';
import whatsappClient from './whatsappClient.js';
import antiBan from './antiBan.js';
import estadisticas from './estadisticas.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/reenvio-config.json';

class ReenvioManager {
  constructor() {
    this.config = {
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: [],
      activo: false
    };

    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.cargarConfiguracion();
    this.colaMensajes = [];
    this.procesando = false;
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.config = { ...this.config, ...JSON.parse(data) };
      }
    } catch (error) {
      log.error('Error cargando configuración de reenvío', error.message);
    }
  }

  guardarConfiguracion() {
    try {
      // Memory requirement: synchronous fs.writeFileSync
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de reenvío', error.message);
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
    if (!this.config.activo) return;
    // Only process if it matches the origin explicitly
    if (mensaje.from !== this.config.canalOrigenId) return;

    log.info(`Nuevo mensaje detectado en canal: ${this.config.canalOrigenNombre}`);
    this.colaMensajes.push(mensaje);

    // Trigger process queue WITHOUT awaiting, per memory constraints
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
    // Generic labels per memory
    const txtLog = typeof mensaje.body === 'string' && mensaje.body.length > 0 ? '[Texto]' : '[Media]';
    log.info(`Mensaje: ${txtLog}`);
    log.info(`Destinos: ${this.config.gruposDestino.length} grupos`);

    const tiempoEstimado = antiBan.calcularTiempoEstimado(this.config.gruposDestino.length);
    log.info(`Tiempo estimado: ~${Math.ceil(tiempoEstimado / 1000 / 60)} minutos`);

    let enviados = 0;
    let errores = 0;

    for (let i = 0; i < this.config.gruposDestino.length; i++) {
        const grupo = this.config.gruposDestino[i];

        await antiBan.prepararEnvio();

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

        if ((i + 1) % antiBan.config.gruposPorOleada === 0 && i < this.config.gruposDestino.length - 1) {
            await antiBan.pausaOleada();
        }
    }

    log.success(`Reenvío completado: ${enviados} ✅, ${errores} ❌`);
    log.separador();

    // Loop
    this.procesarCola();
  }
}

export default new ReenvioManager();
