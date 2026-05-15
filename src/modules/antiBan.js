import log from '../utils/logger.js';

class AntiBan {
  constructor() {
    this.config = {
      delayMinimo: 8000,        // 8 seconds min
      delayMaximo: 15000,       // 15 seconds max
      gruposPorOleada: 5,       // Groups before pause
      pausaEntreOleadas: 60000, // 1 minute
      pausaSeguridad: 120000,   // 2 minutes every 15 msgs
      mensajesParaPausa: 15,
    };
  }

  async prepararEnvio() {
    // Delay between 8s and 15s
    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  async postEnvio(mensajesEnviados, totalGrupos) {
    if (mensajesEnviados >= totalGrupos) return;

    if (mensajesEnviados % this.config.mensajesParaPausa === 0) {
        log.warn(`Pausa de seguridad (anti-ban) por 2 minutos...`);
        await new Promise(resolve => setTimeout(resolve, this.config.pausaSeguridad));
    } else if (mensajesEnviados % this.config.gruposPorOleada === 0) {
        log.info(`Pausa entre oleadas por 1 minuto...`);
        await new Promise(resolve => setTimeout(resolve, this.config.pausaEntreOleadas));
    }
  }

  calcularTiempoEstimado(totalGrupos) {
    if (totalGrupos === 0) return 0;
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = (oleadas - 1) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    return tiempoMensajes + Math.max(0, tiempoOleadas) + tiempoPausas;
  }
}

export default new AntiBan();