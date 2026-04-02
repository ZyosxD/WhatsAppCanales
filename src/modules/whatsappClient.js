import pkg from 'whatsapp-web.js';
const { Client, LocalAuth, MessageMedia } = pkg;
import qrcode from 'qrcode-terminal';
import log from '../utils/logger.js';

class WhatsAppClient {
  constructor() {
    this.client = new Client({
      authStrategy: new LocalAuth(),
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
  }

  async inicializar() {
    log.info('Inicializando cliente de WhatsApp...');
    this.configurarEventos();
    await this.client.initialize();
  }

  configurarEventos() {
    this.client.on('qr', (qr) => {
      log.info('Escanea el código QR:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('ready', () => {
      this.ready = true;
      log.success('¡Cliente de WhatsApp listo!');
    });

    this.client.on('authenticated', () => {
        log.success('Autenticado correctamente');
    });

    this.client.on('auth_failure', (msg) => {
        log.error('Fallo en autenticación', msg);
    });

    this.client.on('disconnected', (reason) => {
      this.ready = false;
      log.warn(`Cliente desconectado: ${reason}`);
    });
  }

  async cargarChats() {
    if (!this.ready) throw new Error('Cliente no está listo');
    return await this.client.getChats();
  }

  async obtenerCanales() {
    const chats = await this.cargarChats();
    return chats.filter(chat => chat.isGroup && chat.id._serialized.includes('@newsletter'));
  }

  async obtenerGrupos() {
    const chats = await this.cargarChats();
    const grupos = [];

    for (const chat of chats) {
      if (chat.isGroup && chat.id._serialized.includes('@g.us')) {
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

  async enviarMensaje(id, texto) {
    if (!this.ready) throw new Error('Cliente no está listo');
    try {
      await this.client.sendMessage(id, texto);
      return true;
    } catch (error) {
      log.error(`Error enviando mensaje a ${log.redact(id)}`, error);
      return false;
    }
  }

    async reenviarMensaje(msg, id) {
        if (!this.ready) throw new Error('Cliente no está listo');
        try {
            await msg.forward(id);
            return true;
        } catch (error) {
            log.error(`Error reenviando mensaje a ${log.redact(id)}`, error);
            if(msg.body) {
                return await this.enviarMensaje(id, msg.body);
            }
            return false;
        }
    }

  async enviarMedia(id, media, caption = '') {
      if (!this.ready) throw new Error('Cliente no está listo');
      try {
          await this.client.sendMessage(id, media, { caption });
          return true;
      } catch (error) {
          log.error(`Error enviando media a ${log.redact(id)}`, error);
          return false;
      }
  }

  async descargarMedia(msg) {
      if (!this.ready) throw new Error('Cliente no está listo');
      try {
          if (msg.hasMedia) {
              return await msg.downloadMedia();
          }
          return null;
      } catch (error) {
          log.error('Error descargando media', error);
          return null;
      }
  }

  async obtenerInfoGrupo(id) {
      if (!this.ready) throw new Error('Cliente no está listo');
      try {
          const chat = await this.client.getChatById(id);
          if (chat && chat.isGroup) {
              return {
                  id: chat.id._serialized,
                  nombre: chat.name,
                  descripcion: chat.description,
                  participantes: chat.participants?.length || 0,
                  soloAdmins: chat.announce || false
              };
          }
          return null;
      } catch (error) {
          log.error(`Error obteniendo info de grupo ${log.redact(id)}`, error);
          return null;
      }
  }

  estaConectado() {
    return this.ready;
  }
}

export default new WhatsAppClient();
