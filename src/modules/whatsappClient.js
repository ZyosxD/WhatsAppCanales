import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import { log } from '../utils/logger.js';

class WhatsAppClient {
  constructor() {
    const puppeteerArgs = [
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--disable-gpu'
    ];

    if (process.env.PUPPETEER_SKIP_SANDBOX === 'true') {
      puppeteerArgs.push('--no-sandbox');
    }

    this.client = new Client({
      authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
      puppeteer: {
        headless: true,
        args: puppeteerArgs
      }
    });

    this.conectado = false;
    this.gruposCache = [];
    this.canalesCache = [];
  }

  async inicializar() {
    log.info('Inicializando cliente de WhatsApp...');
    this.client.initialize();
  }

  configurarEventos(onMessageCallback) {
    this.client.on('qr', (qr) => {
      log.info('Escanea este código QR con tu WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('ready', async () => {
      this.conectado = true;
      log.success('WhatsApp conectado exitosamente!');
      await this.cargarChats();
    });

    this.client.on('disconnected', (reason) => {
      this.conectado = false;
      log.warn(`WhatsApp desconectado: ${reason}`);
      log.info('Intentando reconectar en 5 segundos...');
      setTimeout(() => this.client.initialize(), 5000);
    });

    this.client.on('message', async (msg) => {
      if (onMessageCallback) {
        await onMessageCallback(msg);
      }
    });
  }

  async cargarChats() {
    log.info('Cargando lista de chats...');
    try {
      const chats = await this.client.getChats();

      this.canalesCache = [];
      this.gruposCache = [];

      for (const chat of chats) {
        if (chat.id._serialized.endsWith('@newsletter')) {
          this.canalesCache.push({
            id: chat.id._serialized,
            nombre: chat.name
          });
        } else if (chat.isGroup) {
          let puedoEscribir = true;

          if (chat.participants) {
            const miNumero = this.client.info.wid._serialized;
            const soyAdmin = chat.participants.some(
              p => p.id._serialized === miNumero && (p.isAdmin || p.isSuperAdmin)
            );

            if (chat.announce && !soyAdmin) {
              puedoEscribir = false;
            }
          }

          this.gruposCache.push({
            id: chat.id._serialized,
            nombre: chat.name,
            participantes: chat.participants?.length || 0,
            puedoEscribir,
            soloAdmins: chat.announce || false,
          });
        }
      }

      log.success(`Cargados ${this.gruposCache.length} grupos y ${this.canalesCache.length} canales.`);
    } catch (error) {
      log.error('Error cargando chats', error);
    }
  }

  async obtenerCanales() {
    if (this.canalesCache.length === 0) await this.cargarChats();
    return this.canalesCache;
  }

  async obtenerGrupos() {
    if (this.gruposCache.length === 0) await this.cargarChats();
    return this.gruposCache;
  }

  async obtenerInfoGrupo(id) {
    const chat = await this.client.getChatById(id);
    return chat;
  }

  async enviarMensaje(id, texto) {
    if (!this.conectado) throw new Error('WhatsApp no conectado');
    return await this.client.sendMessage(id, texto);
  }

  async reenviarMensaje(mensaje, destinoId) {
    if (!this.conectado) throw new Error('WhatsApp no conectado');
    return await mensaje.forward(destinoId);
  }

  async enviarMedia(id, media, caption = '') {
    if (!this.conectado) throw new Error('WhatsApp no conectado');
    return await this.client.sendMessage(id, media, { caption });
  }

  async descargarMedia(mensaje) {
    if (!mensaje.hasMedia) return null;
    return await mensaje.downloadMedia();
  }

  estaConectado() {
    return this.conectado;
  }

  async cerrar() {
    await this.client.destroy();
    this.conectado = false;
    log.info('Cliente de WhatsApp cerrado.');
  }
}

export const whatsappClient = new WhatsAppClient();
