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
    this.contadorOleada = 0;
  }

  _esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async prepararEnvio() {
    // Delay aleatorio entre mensajes
    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    await this._esperar(delay);
  }

  async postEnvio() {
    this.contadorMensajes++;
    this.contadorOleada++;

    // Pausa de seguridad cada 15 mensajes
    if (this.contadorMensajes >= this.config.mensajesParaPausa) {
      log.info(`[Anti-Ban] Pausa de seguridad de ${this.config.pausaSeguridad/1000}s iniciada...`);
      await this._esperar(this.config.pausaSeguridad);
      this.contadorMensajes = 0; // Reset
      this.contadorOleada = 0; // Reset oleada as well to avoid double pauses
      return;
    }

    // Pausa entre oleadas
    if (this.contadorOleada >= this.config.gruposPorOleada) {
      log.info(`[Anti-Ban] Pausa entre oleadas de ${this.config.pausaEntreOleadas/1000}s iniciada...`);
      await this._esperar(this.config.pausaEntreOleadas);
      this.contadorOleada = 0;
    }
  }

  calcularTiempoEstimado(totalGrupos) {
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = Math.max(0, oleadas - 1) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    const totalMs = tiempoMensajes + tiempoOleadas + tiempoPausas;
    return totalMs;
  }
}

export default new AntiBan();
