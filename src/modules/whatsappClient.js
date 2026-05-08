import { Client, LocalAuth, MessageMedia } from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

class WhatsAppClient {
  constructor() {
    const puppeteerArgs = [
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--disable-gpu'
    ];

    if (ENV.bot.disableSandbox) {
        puppeteerArgs.push('--no-sandbox', '--disable-setuid-sandbox');
    }

    this.client = new Client({
      authStrategy: new LocalAuth({ clientId: 'whatsapp-bot' }),
      puppeteer: {
        headless: true,
        args: puppeteerArgs,
      }
    });

    this.ready = false;
    this.grupos = [];
    this.canales = [];
  }

  async inicializar() {
    log.info('Inicializando cliente de WhatsApp...');
    this.configurarEventos();
    try {
      await this.client.initialize();
    } catch (error) {
      log.error('Error al inicializar el cliente', error);
      throw error;
    }
  }

  configurarEventos() {
    this.client.on('qr', (qr) => {
      log.info('Escanea este QR con tu WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('ready', async () => {
      this.ready = true;
      log.success('WhatsApp conectado y listo');
      await this.cargarChats();
    });

    this.client.on('disconnected', (reason) => {
      this.ready = false;
      log.error(`WhatsApp desconectado: ${reason}`);
    });

    this.client.on('auth_failure', (msg) => {
      this.ready = false;
      log.error('Fallo en la autenticación. Por favor, borra la carpeta .wwebjs_auth y reinicia.', msg);
    });
  }

  async cargarChats() {
    try {
      log.info('Cargando grupos y canales...');
      this.canales = await this.obtenerCanales();
      this.grupos = await this.obtenerGrupos();
      log.success(`Cargados ${this.canales.length} canales y ${this.grupos.length} grupos (${this.grupos.filter(g => g.puedoEscribir).length} con permiso de escritura).`);
    } catch (error) {
      log.error('Error cargando chats', error);
    }
  }

  async obtenerCanales() {
    const chats = await this.client.getChats();
    return chats.filter(c => c.id._serialized.includes('@newsletter')).map(c => ({
      id: c.id._serialized,
      nombre: c.name
    }));
  }

  async obtenerGrupos() {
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
  }

  async obtenerInfoGrupo(id) {
    const chat = await this.client.getChatById(id);
    if (!chat || !chat.isGroup) return null;
    return {
       id: chat.id._serialized,
       nombre: chat.name,
       descripcion: chat.description,
       participantes: chat.participants?.length || 0
    };
  }

  async enviarMensaje(id, txt) {
    try {
      await this.client.sendMessage(id, txt);
      return true;
    } catch (error) {
      log.error(`Error enviando mensaje a ${log.redact(id)}`, error);
      return false;
    }
  }

  async reenviarMensaje(msg, id) {
    try {
      await msg.forward(id);
      return true;
    } catch (error) {
      log.error(`Error reenviando mensaje a ${log.redact(id)}`, error);
      return false;
    }
  }

  async enviarMedia(id, media, caption = '') {
     try {
         await this.client.sendMessage(id, media, { caption });
         return true;
     } catch (error) {
         log.error(`Error enviando media a ${log.redact(id)}`, error);
         return false;
     }
  }

  async descargarMedia(msg) {
      if (msg.hasMedia) {
          try {
              return await msg.downloadMedia();
          } catch (error) {
              log.error('Error descargando media', error);
              return null;
          }
      }
      return null;
  }

  estaConectado() {
    return this.ready;
  }

  async cerrar() {
    log.info('Cerrando cliente de WhatsApp...');
    await this.client.destroy();
  }
}

export default new WhatsAppClient();