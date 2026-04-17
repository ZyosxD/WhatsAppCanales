import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import { log } from '../utils/logger.js';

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
        ],
      }
    });
    this.ready = false;
  }

  async inicializar() {
    log.info('Inicializando cliente de WhatsApp...');
    this.configurarEventos();

    try {
      await this.client.initialize();
    } catch (error) {
      log.error('Error al inicializar WhatsApp:', error.message);
      process.exit(1);
    }
  }

  configurarEventos() {
    this.client.on('qr', (qr) => {
      log.separador('NUEVA SESIÓN REQUERIDA');
      log.info('Escanea el siguiente código QR con tu WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('ready', () => {
      this.ready = true;
      log.success('WhatsApp conectado exitosamente.');
    });

    this.client.on('disconnected', (reason) => {
      this.ready = false;
      log.error('WhatsApp desconectado:', reason);
    });

    this.client.on('auth_failure', (msg) => {
      this.ready = false;
      log.error('Fallo en la autenticación:', msg);
    });
  }

  estaConectado() {
    return this.ready;
  }

  async obtenerCanales() {
    try {
      const chats = await this.client.getChats();
      const canales = chats.filter(c => c.id._serialized.includes('@newsletter'));
      return canales.map(c => ({
        id: c.id._serialized,
        nombre: c.name
      }));
    } catch (error) {
      log.error('Error obteniendo canales:', error.message);
      return [];
    }
  }

  async obtenerGrupos() {
    try {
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
    } catch (error) {
      log.error('Error obteniendo grupos:', error.message);
      return [];
    }
  }

  async cargarChats() {
    log.info('Cargando chats...');
    // Simply pre-warms the cache by fetching them once
    await this.obtenerGrupos();
    await this.obtenerCanales();
  }

  async enviarMensaje(id, txt) {
    if (!this.ready) return false;
    try {
      await this.client.sendMessage(id, txt);
      return true;
    } catch (error) {
      log.error(`Error enviando mensaje a ${id}:`, error.message);
      return false;
    }
  }

  async reenviarMensaje(msg, id) {
    if (!this.ready) return false;
    try {
      await msg.forward(id);
      return true;
    } catch (error) {
      log.warn(`Fallo al reenviar con forward(), intentando enviarMensaje fallback. Error: ${error.message}`);
      if (msg.body) {
        return await this.enviarMensaje(id, msg.body);
      }
      return false;
    }
  }

  async cerrar() {
    if (this.ready) {
      await this.client.destroy();
      this.ready = false;
    }
  }
}

export const whatsappClient = new WhatsAppClient();
