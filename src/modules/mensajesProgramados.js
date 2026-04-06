import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';
import cron from 'node-cron';
import ENV from '../utils/env.js';
import whatsappClient from './whatsappClient.js';

class MensajesProgramados {
    constructor() {
        this.dataFile = path.resolve('data/mensajes-programados.json');
        this.colaEscritura = Promise.resolve();
        this.programaciones = [];
        this.cargarDatos();
        this.iniciarCron();
    }

    async cargarDatos() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const dataStr = await fs.promises.readFile(this.dataFile, 'utf-8');
                this.programaciones = JSON.parse(dataStr);
            }
        } catch (error) {
            log.error('Error al cargar mensajes programados', error);
        }
    }

    async guardarDatos() {
        this.colaEscritura = this.colaEscritura.then(async () => {
            try {
                if (!fs.existsSync(path.dirname(this.dataFile))) {
                    await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
                }
                await fs.promises.writeFile(this.dataFile, JSON.stringify(this.programaciones, null, 2), 'utf-8');
            } catch (error) {
                log.error('Error al guardar mensajes programados', error);
            }
        });
        return this.colaEscritura;
    }

    async agregarProgramacion(prog) {
        this.programaciones.push(prog);
        await this.guardarDatos();
    }

    async eliminarProgramacion(id) {
        this.programaciones = this.programaciones.filter(p => p.id !== id);
        await this.guardarDatos();
    }

    _getNowZoned() {
        const now = new Date();
        if (!ENV.horarios.timezone) {
            return { now, dateStr: now.toISOString().split('T')[0], timeStr: '00:00' };
        }

        try {
            const dateOpts = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
            const formatterDate = new Intl.DateTimeFormat('en-CA', dateOpts);
            const dateStr = formatterDate.format(now); // YYYY-MM-DD

            const timeOpts = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };
            const formatterTime = new Intl.DateTimeFormat('en-US', timeOpts);
            let timeStr = formatterTime.format(now);
            if (timeStr.startsWith('24:')) {
                timeStr = timeStr.replace('24:', '00:');
            }

            return { now, dateStr, timeStr };
        } catch (e) {
            log.error('Error format timezone', e);
            return { now, dateStr: now.toISOString().split('T')[0], timeStr: '00:00' };
        }
    }

    iniciarCron() {
        cron.schedule('* * * * *', async () => {
            const { dateStr, timeStr } = this._getNowZoned();

            for (const prog of this.programaciones) {
                if (!prog.activo) continue;

                let shouldRun = false;
                if (prog.recurrente) {
                    if (prog.horaRecurrente === timeStr) shouldRun = true;
                } else {
                    const progDate = new Date(prog.fechaHora);
                    const { dateStr: pDateStr, timeStr: pTimeStr } = this._getNowZonedForDate(progDate);
                    if (pDateStr === dateStr && pTimeStr === timeStr) {
                        shouldRun = true;
                    }
                }

                if (shouldRun) {
                    await this.ejecutarEnvio(prog);
                    if (!prog.recurrente) {
                        prog.activo = false;
                        await this.guardarDatos();
                    }
                }
            }
        });
    }

    _getNowZonedForDate(date) {
        if (!ENV.horarios.timezone) {
            return { dateStr: date.toISOString().split('T')[0], timeStr: '00:00' };
        }
        const dateOpts = { timeZone: ENV.horarios.timezone, year: 'numeric', month: '2-digit', day: '2-digit' };
        const formatterDate = new Intl.DateTimeFormat('en-CA', dateOpts);
        const dateStr = formatterDate.format(date);

        const timeOpts = { timeZone: ENV.horarios.timezone, hour: '2-digit', minute: '2-digit', hour12: false };
        const formatterTime = new Intl.DateTimeFormat('en-US', timeOpts);
        let timeStr = formatterTime.format(date);
        if (timeStr.startsWith('24:')) timeStr = timeStr.replace('24:', '00:');

        return { dateStr, timeStr };
    }

    async ejecutarEnvio(prog) {
        log.info(`Ejecutando programacion: ${prog.id}`);
        const chunkSize = 3;
        for (let i = 0; i < prog.destinos.length; i += chunkSize) {
            const chunk = prog.destinos.slice(i, i + chunkSize);
            await Promise.all(chunk.map(async (destino) => {
                await whatsappClient.enviarMensaje(destino, prog.mensaje);
            }));
            if (i + chunkSize < prog.destinos.length) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }
}

const mensajesProgramados = new MensajesProgramados();
export default mensajesProgramados;
