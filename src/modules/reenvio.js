import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { antiBan } from './antiBan.js';
import { estadisticas } from './estadisticas.js';
import { whatsappClient } from './whatsappClient.js';

const CONFIG_FILE = path.join(process.cwd(), 'data', 'reenvio-config.json');

class ReenvioManager {
  constructor() {
    this.config = {
      canalOrigenId: null,
      canalOrigenNombre: '',
      gruposDestino: [],
      activo: false
    };
    this.colaMensajes = [];
    this.procesando = false;
    this.cargarConfiguracion();
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(CONFIG_FILE)) {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
        const parseados = JSON.parse(raw);
        this.config = { ...this.config, ...parseados };
      } else {
        this.guardarConfiguracion();
      }
    } catch (error) {
      log.error('Error cargando configuración de reenvío', error);
    }
  }

  guardarConfiguracion() {
    try {
      if (!fs.existsSync(path.dirname(CONFIG_FILE))) {
        fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
      }
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de reenvío', error);
    }
  }

  setCanalOrigen(id, nombre) {
    this.config.canalOrigenId = id;
    this.config.canalOrigenNombre = nombre;
    this.guardarConfiguracion();
  }

  setGruposDestino(grupos) {
    this.config.gruposDestino = grupos;
    this.guardarConfiguracion();
  }

  toggleActivo(estado) {
      this.config.activo = estado;
      this.guardarConfiguracion();
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo) return;

    // Check if it's from the origin channel
    if (this.config.canalOrigenId && mensaje.from === this.config.canalOrigenId) {
        log.info(`Mensaje detectado del canal origen: ${this.config.canalOrigenNombre}`);
        this.colaMensajes.push(mensaje);

        if (!this.procesando) {
            this.procesarCola(); // Fire and forget
        }
    }
  }

  async procesarCola() {
    if (this.procesando || this.colaMensajes.length === 0) return;

    this.procesando = true;

    while (this.colaMensajes.length > 0) {
        const mensaje = this.colaMensajes.shift();
        const tipoLog = mensaje.hasMedia ? '[Media]' : '[Texto]';
        log.separador(`INICIANDO REENVÍO ${tipoLog}`);

        const totalGrupos = this.config.gruposDestino.length;
        if (totalGrupos === 0) {
            log.warn('No hay grupos destino configurados.');
            continue;
        }

        const tiempoEst = antiBan.calcularTiempoEstimado(totalGrupos);
        log.info(`Enviando a ${totalGrupos} grupos. Tiempo estimado: ${antiBan.formatTime(tiempoEst)}`);

        let exitosos = 0;
        let errores = 0;

        for (let i = 0; i < totalGrupos; i++) {
            const grupo = this.config.gruposDestino[i];

            await antiBan.prepararEnvio(i);

            try {
                const result = await whatsappClient.reenviarMensaje(mensaje, grupo.id);
                if (result) {
                    exitosos++;
                    estadisticas.registrarReenvio(true);
                    log.reenvio(this.config.canalOrigenNombre, grupo.nombre, true);
                } else {
                    errores++;
                    estadisticas.registrarReenvio(false);
                    log.reenvio(this.config.canalOrigenNombre, grupo.nombre, false);
                }
            } catch (error) {
                errores++;
                estadisticas.registrarReenvio(false);
                log.reenvio(this.config.canalOrigenNombre, grupo.nombre, false);
            }

            await antiBan.postEnvio(i);
        }

        log.info(`Resumen de reenvío: ✅ ${exitosos}/${totalGrupos} enviados, ❌ ${errores} errores`);
    }

    this.procesando = false;
  }
}

export const reenvioManager = new ReenvioManager();
