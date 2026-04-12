import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import { log } from '../utils/logger.js';

class WhatsAppClient {
  constructor() {
    this.ready = false;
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
  }

  estaConectado() {
    return this.ready;
  }

  async inicializar() {
    return new Promise((resolve, reject) => {
      this.client.on('qr', (qr) => {
        log.info('Escanea el siguiente código QR con WhatsApp:');
        qrcode.generate(qr, { small: true });
      });

      this.client.on('ready', () => {
        this.ready = true;
        log.success('WhatsApp Web conectado correctamente!');
        resolve();
      });

      this.client.on('disconnected', (reason) => {
        this.ready = false;
        log.warn(`WhatsApp Web desconectado: ${reason}`);
      });

      this.client.on('auth_failure', (msg) => {
        log.error('Fallo de autenticación', msg);
        reject(msg);
      });

      this.client.initialize().catch(err => {
        log.error('Error inicializando cliente WhatsApp', err);
        reject(err);
      });
    });
  }

  configurarEventos(onMessageCallback) {
    this.client.on('message', async (msg) => {
      if (!this.ready) return;
      try {
        await onMessageCallback(msg);
      } catch (err) {
        log.error('Error procesando mensaje en callback', err);
      }
    });
  }

  async cargarChats() {
    if (!this.ready) return;
    log.info('Cargando chats...');
    // Se delega a obtenerCanales y obtenerGrupos según se necesite
  }

  async obtenerCanales() {
    if (!this.ready) return [];
    try {
      const chats = await this.client.getChats();
      return chats.filter(c => c.id._serialized.includes('@newsletter')).map(c => ({
        id: c.id._serialized,
        nombre: c.name
      }));
    } catch (error) {
      log.error('Error obteniendo canales', error);
      return [];
    }
  }

  async obtenerGrupos() {
    if (!this.ready) return [];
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
    } catch (error) {
      log.error('Error obteniendo grupos', error);
      return [];
    }
  }

  async obtenerInfoGrupo(id) {
    if (!this.ready) return null;
    try {
      const chat = await this.client.getChatById(id);
      return chat;
    } catch (error) {
      log.error(`Error obteniendo info del grupo ${id}`, error);
      return null;
    }
  }

  async enviarMensaje(id, txt) {
    if (!this.ready) return null;
    try {
      return await this.client.sendMessage(id, txt);
    } catch (error) {
      log.error(`Error enviando mensaje a ${log.redact(id)}`, error);
      return null;
    }
  }

  async reenviarMensaje(msg, id) {
    if (!this.ready) return false;
    try {
      await msg.forward(id);
      return true;
    } catch (error) {
      log.warn(`Fallo al reenviar con forward() a ${log.redact(id)}, intentando fallback...`);
      // Fallback
      if (msg.hasMedia) {
          try {
              const media = await msg.downloadMedia();
              if (media) {
                 await this.client.sendMessage(id, media, { caption: msg.body || '' });
                 return true;
              }
          } catch(e) {
              log.error(`Fallo descargando/enviando media de respaldo a ${log.redact(id)}`, e);
          }
      } else if (msg.body) {
        const sent = await this.enviarMensaje(id, msg.body);
        if (sent) return true;
      }
      return false;
    }
  }

  async cerrar() {
    if (this.client) {
      await this.client.destroy();
    }
  }
}

export const whatsappClient = new WhatsAppClient();
