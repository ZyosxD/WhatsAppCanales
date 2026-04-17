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

  async prepararEnvio() {
    const delay = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
    log.debug(`[AntiBan] Esperando ${delay / 1000}s antes de enviar...`);
    await this.esperar(delay);
  }

  async postEnvio() {
    this.mensajesEnviados++;

    // Check security pause first
    if (this.mensajesEnviados % this.config.mensajesParaPausa === 0) {
      log.info(`[AntiBan] Pausa de seguridad de 2 minutos alcanzada (${this.config.mensajesParaPausa} mensajes)...`);
      await this.esperar(this.config.pausaSeguridad);
    }
    // Otherwise check wave pause
    else if (this.mensajesEnviados % this.config.gruposPorOleada === 0) {
      log.info(`[AntiBan] Oleada de ${this.config.gruposPorOleada} completada. Pausando 1 minuto...`);
      await this.esperar(this.config.pausaEntreOleadas);
    }
  }

  calcularTiempoEstimado(totalGrupos) {
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = (oleadas > 0 ? oleadas - 1 : 0) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    const totalMs = tiempoMensajes + tiempoOleadas + tiempoPausas;
    return totalMs;
  }

  esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const antiBan = new AntiBan();
