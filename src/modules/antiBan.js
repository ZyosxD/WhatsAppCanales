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
    this.contadorMensajes = 0;
  }

  async esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  obtenerDelayAleatorio() {
    return Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
  }

  async prepararEnvio() {
    const delay = this.obtenerDelayAleatorio();
    await this.esperar(delay);

    this.contadorMensajes++;
  }

  async postEnvio() {
    if (this.contadorMensajes > 0 && this.contadorMensajes % this.config.mensajesParaPausa === 0) {
        log.warn(`Pausa de seguridad de ${this.config.pausaSeguridad / 1000}s activada...`);
        await this.esperar(this.config.pausaSeguridad);
    }
  }

  async pausaOleada() {
      log.info(`Pausa entre oleadas de ${this.config.pausaEntreOleadas / 1000}s...`);
      await this.esperar(this.config.pausaEntreOleadas);
  }

  calcularTiempoEstimado(totalGrupos) {
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = (oleadas - 1) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    return tiempoMensajes + tiempoOleadas + tiempoPausas;
  }
}

export default new AntiBan();
