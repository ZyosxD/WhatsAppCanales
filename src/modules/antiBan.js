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

    async _delayAleatorio() {
        const ms = Math.floor(Math.random() * (this.config.delayMaximo - this.config.delayMinimo + 1)) + this.config.delayMinimo;
        await new Promise(resolve => setTimeout(resolve, ms));
    }

    async _pausa(ms) {
        await new Promise(resolve => setTimeout(resolve, ms));
    }

    async prepararEnvio() {
        await this._delayAleatorio();
    }

    async postEnvio() {
        this.contadorMensajes++;
        this.contadorOleada++;

        if (this.contadorMensajes >= this.config.mensajesParaPausa) {
            log.info(`AntiBan: Pausa de seguridad iniciada (${this.config.pausaSeguridad / 1000}s)`);
            await this._pausa(this.config.pausaSeguridad);
            this.contadorMensajes = 0;
            this.contadorOleada = 0; // Reset wave counter too after safety pause
        } else if (this.contadorOleada >= this.config.gruposPorOleada) {
            log.info(`AntiBan: Fin de oleada, pausa iniciada (${this.config.pausaEntreOleadas / 1000}s)`);
            await this._pausa(this.config.pausaEntreOleadas);
            this.contadorOleada = 0;
        }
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

const antiBan = new AntiBan();
export default antiBan;
