import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';

class Estadisticas {
    constructor() {
        this.dataFile = path.resolve('data/estadisticas.json');
        this.colaEscritura = Promise.resolve();
        this.stats = {
            mensajesRecibidos: 0,
            mensajesEnviados: 0,
            errores: 0,
            reenviosExitosos: 0,
            porHora: {},
            sesionInicio: new Date().toISOString(),
            alertas: { urgente: 0, oportunidad: 0, importante: 0 }
        };
        this.cargarDatos();
    }

    async cargarDatos() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const data = await fs.promises.readFile(this.dataFile, 'utf-8');
                this.stats = { ...this.stats, ...JSON.parse(data), sesionInicio: new Date().toISOString() };
            }
        } catch (error) {
            log.error('Error al cargar estadisticas', error);
        }
    }

    async guardarDatos() {
        this.colaEscritura = this.colaEscritura.then(async () => {
            try {
                if (!fs.existsSync('data')) {
                    await fs.promises.mkdir('data', { recursive: true });
                }
                await fs.promises.writeFile(this.dataFile, JSON.stringify(this.stats, null, 2), 'utf-8');
            } catch (error) {
                log.error('Error al guardar estadisticas', error);
            }
        });
        return this.colaEscritura;
    }

    async registrarRecibido() {
        this.stats.mensajesRecibidos++;
        const hora = new Date().getHours().toString();
        this.stats.porHora[hora] = (this.stats.porHora[hora] || 0) + 1;
        await this.guardarDatos();
    }

    async registrarEnviado() {
        this.stats.mensajesEnviados++;
        await this.guardarDatos();
    }

    async registrarError() {
        this.stats.errores++;
        await this.guardarDatos();
    }

    async registrarReenvio(exito) {
        if (exito) {
            this.stats.reenviosExitosos++;
        } else {
            this.stats.errores++;
        }
        await this.guardarDatos();
    }

    async registrarAlerta(tipo) {
        if (!this.stats.alertas) this.stats.alertas = { urgente: 0, oportunidad: 0, importante: 0 };
        if (this.stats.alertas[tipo] !== undefined) {
            this.stats.alertas[tipo]++;
            await this.guardarDatos();
        }
    }
}

const estadisticas = new Estadisticas();
export default estadisticas;
