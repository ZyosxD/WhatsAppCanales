import { log } from '../utils/logger.js';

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
    this.contadorOleada = 0;
    this.contadorTotal = 0;
  }

  async esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getDelayAleatorio() {
    return Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
  }

  async prepararEnvio() {
    const delay = this.getDelayAleatorio();
    log.debug(`[AntiBan] Esperando ${delay}ms antes del envío...`);
    await this.esperar(delay);
  }

  async postEnvio() {
    this.contadorOleada++;
    this.contadorTotal++;

    if (this.contadorTotal % this.config.mensajesParaPausa === 0) {
      log.info(`[AntiBan] Pausa de seguridad alcanzada (15 mensajes). Esperando 2 minutos...`);
      await this.esperar(this.config.pausaSeguridad);
      this.contadorOleada = 0; // Reiniciar oleada después de pausa larga
    } else if (this.contadorOleada >= this.config.gruposPorOleada) {
      log.info(`[AntiBan] Fin de oleada (${this.config.gruposPorOleada} grupos). Pausando 1 minuto...`);
      await this.esperar(this.config.pausaEntreOleadas);
      this.contadorOleada = 0;
    }
  }

  calcularTiempoEstimado(totalGrupos) {
    if (totalGrupos === 0) return 0;
    const delayPromedio = (this.config.delayMinimo + this.config.delayMaximo) / 2;
    const oleadas = Math.ceil(totalGrupos / this.config.gruposPorOleada);
    const pausasSeguridad = Math.floor(totalGrupos / this.config.mensajesParaPausa);

    const tiempoMensajes = totalGrupos * delayPromedio;
    const tiempoOleadas = oleadas > 0 ? (oleadas - 1) * this.config.pausaEntreOleadas : 0;
    const tiempoPausas = pausasSeguridad * this.config.pausaSeguridad;

    return tiempoMensajes + tiempoOleadas + tiempoPausas;
  }
}

export const antiBan = new AntiBan();
