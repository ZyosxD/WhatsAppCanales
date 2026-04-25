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

  async prepararEnvio() {
    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    await new Promise(resolve => setTimeout(resolve, delay));
    this.contadorMensajes++;
  }

  async pausaOleada() {
      log.info(`🌊 Pausa de oleada: Esperando ${this.config.pausaEntreOleadas / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, this.config.pausaEntreOleadas));
  }

  async postEnvio() {
      if (this.contadorMensajes > 0 && this.contadorMensajes % this.config.mensajesParaPausa === 0) {
          log.warn(`🛡️ Pausa de seguridad anti-ban (${this.config.pausaSeguridad / 1000}s)...`);
          await new Promise(resolve => setTimeout(resolve, this.config.pausaSeguridad));
      }
  }

  calcularTiempoEstimado(totalGrupos) {
    if (totalGrupos === 0) return 0;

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
