import fs from 'fs/promises';
import { log } from '../utils/logger.js';
import { antiBan } from './antiBan.js';
import { whatsappClient } from './whatsappClient.js';
import { estadisticas } from './estadisticas.js';

class ReenvioManager {
  constructor() {
    this.dataFile = 'data/reenvio-config.json';
    this.config = {
      canalOrigenId: '',
      canalOrigenNombre: '',
      gruposDestino: [],
      activo: false
    };
    this.colaMensajes = [];
    this.procesando = false;
    this.colaEscritura = Promise.resolve();
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      this.config = JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        await this.guardar();
      } else {
        log.error('Error inicializando config reenvío', error);
      }
    }
  }

  async guardar() {
    this.colaEscritura = this.colaEscritura.then(() =>
      fs.writeFile(this.dataFile, JSON.stringify(this.config, null, 2), 'utf8')
    ).catch(err => log.error('Error guardando config reenvío', err));
    return this.colaEscritura;
  }

  async toggleActivo() {
    this.config.activo = !this.config.activo;
    await this.guardar();
    return this.config.activo;
  }

  async procesarMensaje(mensaje) {
    if (!this.config.activo || !this.config.canalOrigenId) return;

    // Solo reenviar si viene del canal origen configurado
    if (mensaje.from === this.config.canalOrigenId) {
       this.colaMensajes.push(mensaje);
       const tipo = mensaje.hasMedia ? '[Media]' : '[Texto]';
       log.info(`Mensaje ${tipo} recibido del canal origen, agregando a cola de reenvío.`);

       if (!this.procesando) {
         // Procesar cola en background
         this.procesarCola().catch(err => log.error('Error procesando cola de reenvío', err));
       }
    }
  }

  async procesarCola() {
    this.procesando = true;
    while (this.colaMensajes.length > 0) {
      const msg = this.colaMensajes.shift();
      if (!this.config.gruposDestino || this.config.gruposDestino.length === 0) {
          log.warn('No hay grupos destino configurados para reenvío.');
          continue;
      }

      let exitosos = 0;
      let fallidos = 0;

      for (const grupo of this.config.gruposDestino) {
        await antiBan.prepararEnvio();
        const exito = await whatsappClient.reenviarMensaje(msg, grupo.id);
        if (exito) {
           exitosos++;
           await estadisticas.registrarReenvio(true);
           log.reenvio(this.config.canalOrigenNombre || 'Canal', grupo.nombre, true);
        } else {
           fallidos++;
           await estadisticas.registrarReenvio(false);
           log.reenvio(this.config.canalOrigenNombre || 'Canal', grupo.nombre, false);
        }
        await antiBan.postEnvio();
      }
      log.success(`Resumen de reenvío: ✅ ${exitosos}/${this.config.gruposDestino.length} enviados, ❌ ${fallidos} errores`);
    }
    this.procesando = false;
  }
}

export const reenvioManager = new ReenvioManager();
