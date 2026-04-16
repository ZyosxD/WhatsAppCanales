import log from '../utils/logger.js';

class AntiBan {
  constructor() {
    this.config = {
      delayMinimo: 8000,
      delayMaximo: 15000,
      gruposPorOleada: 5,
      pausaEntreOleadas: 60000,
      pausaSeguridad: 120000,
      mensajesParaPausa: 15,
    };
    this.mensajesEnviados = 0;
  }

  async esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  obtenerDelayAleatorio() {
    return Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
  }

  async prepararEnvio() {
    const delay = this.obtenerDelayAleatorio();
    log.debug(`[AntiBan] Esperando ${Math.round(delay / 1000)}s antes del envío...`);
    await this.esperar(delay);
  }

  async postEnvio() {
    this.mensajesEnviados++;
    if (this.mensajesEnviados > 0 && this.mensajesEnviados % this.config.mensajesParaPausa === 0) {
        log.warn(`[AntiBan] Pausa de seguridad (2 mins) alcanzada tras ${this.mensajesEnviados} mensajes.`);
        await this.esperar(this.config.pausaSeguridad);
    }
  }

  async pausaOleada() {
      log.info(`[AntiBan] Pausa entre oleadas (${Math.round(this.config.pausaEntreOleadas / 1000)}s)...`);
      await this.esperar(this.config.pausaEntreOleadas);
  }

  calcularTiempoEstimado(totalGrupos) {
    if (!totalGrupos || totalGrupos <= 0) return 0;
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = oleadas > 1 ? (oleadas - 1) * this.config.pausaEntreOleadas : 0;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    return tiempoMensajes + tiempoOleadas + tiempoPausas;
  }
}

export default new AntiBan();
