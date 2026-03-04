import { log } from '../utils/logger.js';

class AntiBan {
  constructor() {
    this.config = {
      delayMinimo: 8000,
      delayMaximo: 15000,
      gruposPorOleada: 5,
      pausaEntreOleadas: 60000,
      pausaSeguridad: 120000,
      mensajesParaPausa: 15
    };
    this.mensajesEnviadosConsecutivos = 0;
  }

  async prepararEnvio(grupoIndex, totalGrupos) {
    const delayBase = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1) + this.config.delayMinimo);
    log.debug(`AntiBan: Esperando ${delayBase}ms antes de enviar al grupo ${grupoIndex + 1}/${totalGrupos}`);
    await this.esperar(delayBase);
  }

  async postEnvio(grupoIndex, totalGrupos) {
    this.mensajesEnviadosConsecutivos++;

    // Verificar pausa de seguridad (cada 15 mensajes)
    if (this.mensajesEnviadosConsecutivos >= this.config.mensajesParaPausa && grupoIndex < totalGrupos - 1) {
      log.info(`AntiBan: Pausa de seguridad de ${this.config.pausaSeguridad/1000}s para evitar bloqueos...`);
      await this.esperar(this.config.pausaSeguridad);
      this.mensajesEnviadosConsecutivos = 0;
      return;
    }

    // Verificar pausa entre oleadas (cada 5 grupos)
    if ((grupoIndex + 1) % this.config.gruposPorOleada === 0 && grupoIndex < totalGrupos - 1) {
      log.info(`AntiBan: Oleada completada. Pausa de ${this.config.pausaEntreOleadas/1000}s...`);
      await this.esperar(this.config.pausaEntreOleadas);
    }
  }

  calcularTiempoEstimado(totalGrupos) {
    if (totalGrupos === 0) return '0s';

    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = (oleadas - 1) * this.config.pausaEntreOleadas;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    let totalMs = tiempoMensajes;
    if (oleadas > 1) totalMs += tiempoOleadas;
    if (pausasSeguridad > 0) totalMs += tiempoPausas;

    const minutos = Math.floor(totalMs / 60000);
    const segundos = Math.floor((totalMs % 60000) / 1000);

    if (minutos > 0) {
      return `${minutos}m ${segundos}s`;
    }
    return `${segundos}s`;
  }

  esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const antiBan = new AntiBan();
