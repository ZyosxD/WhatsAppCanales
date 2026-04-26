import pkg from 'whatsapp-web.js';
const { Client, LocalAuth } = pkg;
import qrcode from 'qrcode-terminal';
import { log } from '../utils/logger.js';
import { estadisticas } from './estadisticas.js';

class WhatsAppClient {
  constructor() {
    this.client = new Client({
      authStrategy: new LocalAuth({ clientId: 'bot-empresarial' }),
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
      },
    });
    this.ready = false;
    this.configurarEventos();
  }

  configurarEventos() {
    this.client.on('qr', (qr) => {
      log.info('Escanea este código QR con WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('ready', () => {
      this.ready = true;
      log.success('WhatsApp conectado y listo!');
    });

    this.client.on('authenticated', () => {
      log.info('Autenticado correctamente');
    });

    this.client.on('auth_failure', (msg) => {
      log.error('Fallo de autenticación', msg);
    });

    this.client.on('disconnected', (reason) => {
      this.ready = false;
      log.warn('Cliente desconectado: ' + reason);
    });

    // The message handler will be connected in index.js to handle logic orchestration
  }

  async inicializar() {
    log.info('Iniciando cliente de WhatsApp...');
    try {
      await this.client.initialize();
    } catch (err) {
      log.error('Error inicializando el cliente de WhatsApp', err);
    }
  }

  estaConectado() {
    return this.ready;
  }

  async enviarMensaje(id, txt) {
    if (!this.estaConectado()) return false;
    try {
      const resp = await this.client.sendMessage(id, txt);
      estadisticas.registrarMensajeEnviado();
      return resp;
    } catch (error) {
      log.error(`Error al enviar mensaje a ${log.redact(id)}`, error);
      estadisticas.registrarError();
      return null;
    }
  }

  async reenviarMensaje(msg, id) {
    if (!this.estaConectado()) return false;
    try {
      const resp = await msg.forward(id);
      return resp;
    } catch (error) {
      // Fallback
      try {
        if (msg.hasMedia) {
            const media = await msg.downloadMedia();
            return await this.enviarMedia(id, media, msg.body);
        } else if (msg.body) {
           return await this.enviarMensaje(id, msg.body);
        }
        return false;
      } catch (innerError) {
          log.error(`Error al reenviar mensaje a ${log.redact(id)}`, innerError);
          return false;
      }
    }
  }

  async enviarMedia(id, media, caption = '') {
      if (!this.estaConectado()) return false;
      try {
          const resp = await this.client.sendMessage(id, media, { caption });
          estadisticas.registrarMensajeEnviado();
          return resp;
      } catch (error) {
          log.error(`Error al enviar media a ${log.redact(id)}`, error);
          estadisticas.registrarError();
          return null;
      }
  }

  async descargarMedia(msg) {
    if (!msg.hasMedia) return null;
    try {
      return await msg.downloadMedia();
    } catch (error) {
      log.error('Error al descargar media', error);
      return null;
    }
  }

  async obtenerCanales() {
    if (!this.estaConectado()) return [];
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
    if (!this.estaConectado()) return [];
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
      log.error('Error obteniendo grupos', error);
      return [];
    }
  }

  async obtenerInfoGrupo(id) {
     if (!this.estaConectado()) return null;
     try {
         const chat = await this.client.getChatById(id);
         return chat;
     } catch (error) {
         log.error(`Error obteniendo info de grupo ${id}`, error);
         return null;
     }
  }

  async cerrar() {
    if (this.estaConectado()) {
      await this.client.destroy();
      this.ready = false;
      log.info('Cliente de WhatsApp cerrado.');
    }
  }
}

export const whatsappClient = new WhatsAppClient();
