import { log } from '../utils/logger.js';

class AntiBan {
  constructor() {
    this.config = {
      delayMinimo: 8000,        // 8 segundos mínimo
      delayMaximo: 15000,       // 15 segundos máximo
      gruposPorOleada: 5,       // Grupos antes de pausa
      pausaEntreOleadas: 60000, // 1 minuto
      pausaSeguridad: 120000,   // 2 minutos cada 15 msgs
      mensajesParaPausa: 15,
    };
    this.mensajesEnviados = 0;
  }

  async prepararEnvio(indiceGrupo) {
    // Retraso aleatorio básico
    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    await this._esperar(delay);

    this.mensajesEnviados++;
  }

  async postEnvio(indiceGrupo) {
      // Oleada
      if ((indiceGrupo + 1) % this.config.gruposPorOleada === 0) {
          log.info(`Oleada completada. Pausa de anti-ban de ${this.config.pausaEntreOleadas / 1000}s...`);
          await this._esperar(this.config.pausaEntreOleadas);
      }

      // Pausa de seguridad
      if (this.mensajesEnviados >= this.config.mensajesParaPausa) {
          log.info(`Pausa de seguridad alcanzada. Esperando ${this.config.pausaSeguridad / 1000}s...`);
          await this._esperar(this.config.pausaSeguridad);
          this.mensajesEnviados = 0; // Reset
      }
  }

  calcularTiempoEstimado(totalGrupos) {
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = oleadas > 0 ? (oleadas - 1) * this.config.pausaEntreOleadas : 0;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    const totalMs = tiempoMensajes + tiempoOleadas + tiempoPausas;
    return totalMs;
  }

  formatTime(ms) {
      const minutes = Math.floor(ms / 60000);
      const seconds = ((ms % 60000) / 1000).toFixed(0);
      return `${minutes}m ${seconds}s`;
  }

  _esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const antiBan = new AntiBan();
