import log from '../utils/logger.js';

class AntiBan {
  constructor() {
    this.config = {
      delayMinimo: 8000,        // 8 segundos
      delayMaximo: 15000,       // 15 segundos
      gruposPorOleada: 5,       // Grupos antes de pausa
      pausaEntreOleadas: 60000, // 1 minuto
      pausaSeguridad: 120000,   // 2 minutos cada 15 msgs
      mensajesParaPausa: 15,
    };
    this.mensajesEnviados = 0;
  }

  _getRandomDelay() {
    return Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
  }

  async prepararEnvio() {
    const delay = this._getRandomDelay();
    log.debug(`Anti-ban: Esperando ${(delay / 1000).toFixed(1)} segundos...`);
    await new Promise(resolve => setTimeout(resolve, delay));

    this.mensajesEnviados++;

    if (this.mensajesEnviados % this.config.mensajesParaPausa === 0) {
        log.warn(`Anti-ban: Pausa de seguridad alcanzada (${this.config.mensajesParaPausa} mensajes). Esperando 2 minutos...`);
        await new Promise(resolve => setTimeout(resolve, this.config.pausaSeguridad));
    }
  }

  async pausaOleada() {
    log.info(`Anti-ban: Fin de oleada. Pausando por 1 minuto...`);
    await new Promise(resolve => setTimeout(resolve, this.config.pausaEntreOleadas));
  }

  calcularTiempoEstimado(totalGrupos) {
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = (oleadas > 0 ? oleadas - 1 : 0) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    return tiempoMensajes + tiempoOleadas + tiempoPausas;
  }
}

export default new AntiBan();
