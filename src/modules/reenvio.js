import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { antiBan } from './antiBan.js';
import { estadisticas } from './estadisticas.js';
import { whatsappClient } from './whatsappClient.js';

class ReenvioManager {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'reenvio-config.json');
    this.config = this.cargarConfiguracion();
    this.colaMensajes = [];
    this.procesandoCola = false;
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando configuración de reenvío', error);
    }

    return {
      activo: false, // Added activo status for start/stop toggle
      canalOrigenId: null,
      canalOrigenNombre: null,
      gruposDestino: []
    };
  }

  guardarConfiguracion() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de reenvío', error);
    }
  }

  establecerCanalOrigen(id, nombre) {
    this.config.canalOrigenId = id;
    this.config.canalOrigenNombre = nombre;
    this.guardarConfiguracion();
    log.success(`Canal origen configurado: ${nombre}`);
  }

  establecerGruposDestino(grupos) {
    this.config.gruposDestino = grupos.map(g => ({ id: g.id, nombre: g.nombre }));
    this.guardarConfiguracion();
    log.success(`${grupos.length} grupos destino configurados`);
  }

  alternarEstado() {
    this.config.activo = !this.config.activo;
    this.guardarConfiguracion();
    return this.config.activo;
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo || !this.config.canalOrigenId) return;

    if (mensaje.from === this.config.canalOrigenId) {
      log.info(`Nuevo mensaje detectado en canal: ${this.config.canalOrigenNombre}`);
      this.colaMensajes.push(mensaje);

      if (!this.procesandoCola) {
        await this.procesarCola();
      }
    }
  }

  async procesarCola() {
    this.procesandoCola = true;

    while (this.colaMensajes.length > 0) {
      const mensaje = this.colaMensajes.shift();
      const grupos = this.config.gruposDestino;
      const totalGrupos = grupos.length;

      if (totalGrupos === 0) {
        log.warn('Mensaje recibido en canal, pero no hay grupos destino configurados.');
        continue;
      }

      log.separador(`INICIANDO REENVÍO MASIVO`);
      log.info(`Destinos: ${totalGrupos} grupos`);
      log.info(`Tiempo estimado: ${antiBan.calcularTiempoEstimado(totalGrupos)}`);

      let exitosos = 0;
      let errores = 0;

      for (let i = 0; i < totalGrupos; i++) {
        // If the process was stopped mid-queue, break and don't forward more
        if (!this.config.activo) {
            log.warn('Reenvío masivo interrumpido por el administrador.');
            break;
        }

        const grupo = grupos[i];

        try {
          await antiBan.prepararEnvio(i, totalGrupos);

          if (mensaje.hasMedia) {
            log.info(`Enviando media a ${grupo.nombre}...`);
            const media = await whatsappClient.descargarMedia(mensaje);
            if (media) {
              await whatsappClient.enviarMedia(grupo.id, media, mensaje.body);
            } else {
              log.error(`Fallo al descargar media para ${grupo.nombre}`);
              errores++;
              continue;
            }
          } else {
            log.info(`Reenviando texto a ${grupo.nombre}...`);
            await whatsappClient.reenviarMensaje(mensaje, grupo.id);
          }

          log.reenvio(this.config.canalOrigenNombre, grupo.nombre, true);
          estadisticas.registrarReenvio();
          exitosos++;

          await antiBan.postEnvio(i, totalGrupos);

        } catch (error) {
          log.reenvio(this.config.canalOrigenNombre, grupo.nombre, false);
          log.error(`Error reenviando a ${grupo.nombre}`, error);
          estadisticas.registrarError();
          errores++;
        }
      }

      log.separador(`RESUMEN DE REENVÍO`);
      log.success(`✅ ${exitosos}/${totalGrupos} enviados exitosamente`);
      if (errores > 0) log.warn(`❌ ${errores} errores`);
    }

    this.procesandoCola = false;
  }
}

export const reenvioManager = new ReenvioManager();
