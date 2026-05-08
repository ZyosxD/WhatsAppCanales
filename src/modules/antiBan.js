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

  async prepararEnvio(indice, totalGrupos) {
    if (indice === 0) {
      this.contadorMensajes = 0;
      this.calcularTiempoEstimado(totalGrupos);
      return;
    }

    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    log.debug(`[AntiBan] Delay de ${delay / 1000}s`);
    await this.sleep(delay);
  }

  async postEnvio() {
    this.contadorMensajes++;

    if (this.contadorMensajes % this.config.mensajesParaPausa === 0) {
      log.info(`[AntiBan] Pausa de seguridad: ${this.config.pausaSeguridad / 1000}s...`);
      await this.sleep(this.config.pausaSeguridad);
    } else if (this.contadorMensajes % this.config.gruposPorOleada === 0) {
      log.info(`[AntiBan] Pausa entre oleadas: ${this.config.pausaEntreOleadas / 1000}s...`);
      await this.sleep(this.config.pausaEntreOleadas);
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

    const totalMs = tiempoMensajes + tiempoOleadas + tiempoPausas;
    const minutos = Math.ceil(totalMs / 60000);

    log.info(`[AntiBan] Tiempo estimado de reenvío: ~${minutos} minutos`);
    return minutos;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default new AntiBan();