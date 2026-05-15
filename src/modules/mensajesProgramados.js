import fs from 'fs';
import nodeCron from 'node-cron';
import whatsappClient from './whatsappClient.js';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

const DATA_FILE = 'data/mensajes-programados.json';

class MensajesProgramados {
    constructor() {
        this.mensajes = [];
        this.tareas = new Map();
        this.cargarDatos();
        this.programarTodos();
    }

    cargarDatos() {
        try {
            if (fs.existsSync(DATA_FILE)) {
                this.mensajes = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
            } else {
                if (!fs.existsSync('data')) {
                    fs.mkdirSync('data', { recursive: true });
                }
            }
        } catch (error) {
            log.error('Error cargando mensajes programados', error);
        }
    }

    guardarDatos() {
        try {
            fs.writeFileSync(DATA_FILE, JSON.stringify(this.mensajes, null, 2));
        } catch (error) {
            log.error('Error guardando mensajes programados', error);
        }
    }

    _getNowZoned() {
        const now = new Date();
        try {
            if (ENV.horarios.timezone) {
                const dateStr = now.toLocaleDateString('en-US', { timeZone: ENV.horarios.timezone });
                const timeStr = now.toLocaleTimeString('en-US', { timeZone: ENV.horarios.timezone, hour12: false });
                return { now, dateStr, timeStr };
            }
        } catch(e) {}
        return { now, dateStr: now.toLocaleDateString(), timeStr: now.toLocaleTimeString('en-US', { hour12: false }) };
    }

    programarTodos() {
        this.mensajes.forEach(msg => {
            if (msg.activo) this.programar(msg);
        });
    }

    programar(msgObj) {
        if (this.tareas.has(msgObj.id)) {
            const task = this.tareas.get(msgObj.id);
            if (task && typeof task.stop === 'function') {
                task.stop();
            } else {
                clearTimeout(task);
            }
        }

        if (msgObj.recurrente) {
            // Recurrent (Daily)
            const [hour, minute] = msgObj.horaRecurrente.split(':');
            const cronStr = `${minute} ${hour} * * *`;
            const options = ENV.horarios.timezone ? { timezone: ENV.horarios.timezone } : {};

            const task = nodeCron.schedule(cronStr, async () => {
                await this.enviarMensaje(msgObj);
            }, options);

            this.tareas.set(msgObj.id, task);
        } else {
            // Once
            const targetDate = new Date(msgObj.fechaHora);
            const now = new Date();
            const delay = targetDate.getTime() - now.getTime();

            if (delay > 0) {
                const task = setTimeout(async () => {
                    await this.enviarMensaje(msgObj);
                    msgObj.activo = false;
                    this.guardarDatos();
                    this.tareas.delete(msgObj.id);
                }, delay);
                this.tareas.set(msgObj.id, task);
            } else {
                msgObj.activo = false;
                this.guardarDatos();
            }
        }
    }

    async enviarMensaje(msgObj) {
        log.info(`Enviando mensaje programado: ${msgObj.id}`);
        for (const destino of msgObj.destinos) {
            await whatsappClient.enviarMensaje(destino, msgObj.mensaje);
        }
    }
}

export default new MensajesProgramados();