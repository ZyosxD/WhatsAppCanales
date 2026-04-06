import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';
import antiBan from './antiBan.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';

class ReenvioManager {
    constructor() {
        this.configFile = path.resolve('data/reenvio-config.json');
        this.colaEscritura = Promise.resolve();
        this.colaMensajes = [];
        this.procesando = false;
        this.config = {
            activo: false,
            canalOrigenId: '',
            canalOrigenNombre: '',
            gruposDestino: []
        };
        this.cargarConfig();
    }

    async cargarConfig() {
        try {
            if (fs.existsSync(this.configFile)) {
                const data = await fs.promises.readFile(this.configFile, 'utf-8');
                this.config = { ...this.config, ...JSON.parse(data) };
            }
        } catch (error) {
            log.error('Error al cargar config de reenvio', error);
        }
    }

    async guardarConfig() {
        this.colaEscritura = this.colaEscritura.then(async () => {
            try {
                if (!fs.existsSync(path.dirname(this.configFile))) {
                    await fs.promises.mkdir(path.dirname(this.configFile), { recursive: true });
                }
                await fs.promises.writeFile(this.configFile, JSON.stringify(this.config, null, 2), 'utf-8');
            } catch (error) {
                log.error('Error al guardar config de reenvio', error);
            }
        });
        return this.colaEscritura;
    }

    async procesarMensaje(mensaje) {
        if (!this.config.activo) return;
        if (mensaje.from !== this.config.canalOrigenId) return;

        this.colaMensajes.push(mensaje);
        if (!this.procesando) {
            this.procesarCola();
        }
    }

    async procesarCola() {
        if (this.colaMensajes.length === 0 || this.procesando) return;
        this.procesando = true;

        while (this.colaMensajes.length > 0) {
            const mensaje = this.colaMensajes.shift();
            const esMedia = mensaje.hasMedia;
            const logType = esMedia ? '[Media]' : '[Texto]';

            log.info(`Procesando reenvío de ${logType} desde canal ${this.config.canalOrigenNombre}`);

            for (const grupo of this.config.gruposDestino) {
                await antiBan.prepararEnvio();
                const exito = await whatsappClient.reenviarMensaje(mensaje, grupo.id);
                await antiBan.postEnvio();

                await estadisticas.registrarReenvio(exito);
                log.reenvio(this.config.canalOrigenNombre, grupo.nombre, exito);
            }
        }

        this.procesando = false;
    }

    async toggleActivo() {
        this.config.activo = !this.config.activo;
        await this.guardarConfig();
        return this.config.activo;
    }
}

const reenvioManager = new ReenvioManager();
export default reenvioManager;
