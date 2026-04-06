import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';

class WhatsAppClient {
    constructor() {
        this.client = new Client({
            authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
            puppeteer: {
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu',
                ]
            }
        });
        this.ready = false;
        this.configurarEventos();
    }

    configurarEventos() {
        this.client.on('qr', (qr) => {
            log.info('Escanea el código QR con WhatsApp');
            qrcode.generate(qr, { small: true });
        });

        this.client.on('ready', () => {
            this.ready = true;
            log.success('WhatsApp Bot está listo!');
        });

        this.client.on('disconnected', (reason) => {
            this.ready = false;
            log.error('Cliente desconectado', reason);
        });
    }

    async inicializar() {
        log.info('Inicializando cliente WhatsApp...');
        await this.client.initialize();
    }

    async cargarChats() {
        if (!this.estaConectado()) return;
        // implementation for pre-loading cache if needed
    }

    async obtenerCanales() {
        if (!this.estaConectado()) return [];
        const chats = await this.client.getChats();
        return chats.filter(c => c.id._serialized.includes('@newsletter')).map(c => ({
            id: c.id._serialized,
            nombre: c.name
        }));
    }

    async obtenerGrupos() {
        if (!this.estaConectado()) return [];
        const chats = await this.client.getChats();
        const grupos = [];

        for (const chat of chats) {
            if (chat.isGroup) {
                let puedoEscribir = true;

                if (chat.participants) {
                    const miNumero = this.client.info.wid._serialized;
                    const soyAdmin = chat.participants.some(
                        p => p.id._serialized === miNumero && (p.isAdmin || p.isSuperAdmin)
                    );

                    // Si grupo es solo admins y no soy admin, no puedo escribir
                    if (chat.announce && !soyAdmin) {
                        puedoEscribir = false;
                    }
                }

                grupos.push({
                    id: chat.id._serialized,
                    nombre: chat.name,
                    participantes: chat.participants?.length || 0,
                    puedoEscribir,
                    soloAdmins: chat.announce || false,
                });
            }
        }
        return grupos;
    }

    async obtenerInfoGrupo(id) {
        if (!this.estaConectado()) return null;
        try {
            const chat = await this.client.getChatById(id);
            return chat;
        } catch (e) {
            return null;
        }
    }

    async enviarMensaje(id, txt) {
        if (!this.estaConectado()) return false;
        try {
            await this.client.sendMessage(id, txt);
            await estadisticas.registrarEnviado();
            return true;
        } catch (e) {
            log.error(`Error enviando mensaje a ${id}`, e);
            await estadisticas.registrarError();
            return false;
        }
    }

    async reenviarMensaje(msg, id) {
        if (!this.estaConectado()) return false;
        try {
            await msg.forward(id);
            await estadisticas.registrarEnviado();
            return true;
        } catch (e) {
            log.warn(`Fallo al hacer forward a ${id}, intentando fallback a send...`);
            try {
                if (msg.body) {
                    await this.enviarMensaje(id, msg.body);
                    return true;
                }
                return false;
            } catch (fallbackErr) {
                log.error(`Fallback failed para ${id}`, fallbackErr);
                return false;
            }
        }
    }

    async enviarMedia(id, mediaObj, caption = '') {
        if (!this.estaConectado()) return false;
        try {
            await this.client.sendMessage(id, mediaObj, { caption });
            await estadisticas.registrarEnviado();
            return true;
        } catch (e) {
            log.error(`Error enviando media a ${id}`, e);
            await estadisticas.registrarError();
            return false;
        }
    }

    async descargarMedia(msg) {
        if (!msg.hasMedia) return null;
        try {
            return await msg.downloadMedia();
        } catch (e) {
            log.error('Error al descargar media', e);
            return null;
        }
    }

    estaConectado() {
        return this.ready;
    }

    async cerrar() {
        if (this.client) {
            await this.client.destroy();
            this.ready = false;
        }
    }
}

const whatsappClient = new WhatsAppClient();
export default whatsappClient;
