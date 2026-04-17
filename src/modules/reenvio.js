import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { antiBan } from './antiBan.js';
import { estadisticas } from './estadisticas.js';

class ReenvioManager {
  constructor() {
    this.dataFile = path.resolve('data/reenvio-config.json');
    this.config = {
      activo: false,
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: []
    };
    this.colaMensajes = [];
    this.procesando = false;
    this.whatsappClient = null;
    this.cargarConfiguracion();
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        this.config = JSON.parse(fileContent);
      }
    } catch (error) {
      log.error('Error cargando configuración de reenvío', error.message);
    }
  }

  guardarConfiguracion() {
    try {
      fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
      fs.writeFileSync(this.dataFile, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (error) {
      log.error('Error al guardar configuración de reenvío', error.message);
    }
  }

  setClient(client) {
    this.whatsappClient = client;
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo || !this.config.canalOrigenId) return;

    if (mensaje.from === this.config.canalOrigenId) {
      this.colaMensajes.push(mensaje);

      if (!this.procesando) {
        // Run background loop without awaiting it per memory specs
        this.procesarCola();
      }
    }
  }

  async procesarCola() {
    this.procesando = true;

    while (this.colaMensajes.length > 0) {
      const msg = this.colaMensajes.shift();
      const tipoContenido = msg.hasMedia ? '[Media]' : '[Texto]';

      log.separador(`NUEVO MENSAJE DE ${this.config.canalOrigenNombre || 'CANAL'}`);
      log.info(`Contenido: ${tipoContenido}`);

      const tiempoEst = antiBan.calcularTiempoEstimado(this.config.gruposDestino.length);
      log.info(`⏳ Tiempo estimado de distribución: ~${Math.ceil(tiempoEst / 60000)} minutos`);

      let exitosos = 0;
      let fallidos = 0;

      for (let i = 0; i < this.config.gruposDestino.length; i++) {
        const grupo = this.config.gruposDestino[i];

        try {
          await antiBan.prepararEnvio();

          const reenviado = await this.whatsappClient.reenviarMensaje(msg, grupo.id);

          if (reenviado) {
            log.reenvio(this.config.canalOrigenNombre, grupo.nombre, true);
            estadisticas.registrarReenvio(true);
            exitosos++;
          } else {
            log.reenvio(this.config.canalOrigenNombre, grupo.nombre, false);
            estadisticas.registrarReenvio(false);
            fallidos++;
          }

          await antiBan.postEnvio();
        } catch (error) {
          log.reenvio(this.config.canalOrigenNombre, grupo.nombre, false);
          estadisticas.registrarReenvio(false);
          fallidos++;
        }
      }

      log.separador('RESUMEN DE REENVÍO');
      log.success(`✅ ${exitosos}/${this.config.gruposDestino.length} enviados`);
      if (fallidos > 0) log.warn(`❌ ${fallidos} errores`);
    }

    this.procesando = false;
  }

  toggleActivo() {
    this.config.activo = !this.config.activo;
    this.guardarConfiguracion();
    return this.config.activo;
  }
}

export const reenvioManager = new ReenvioManager();
