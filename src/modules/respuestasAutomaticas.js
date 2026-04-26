import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';

const DATA_FILE = path.join(process.cwd(), 'data', 'respuestas.json');

class RespuestasAutomaticas {
  constructor() {
    this.data = {
      activo: true,
      palabrasActivacion: ["hola", "menu", "info", "buenos dias", "quiero informacion", "ayuda"],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: "¡Hola! 👋 Bienvenido a nuestro servicio.\n¿En qué podemos ayudarte el día de hoy?",
        opciones: [
          { numero: 1, texto: "📋 Información", respuesta: "Ofrecemos servicios empresariales y automatización de WhatsApp." },
          { numero: 2, texto: "💰 Precios", respuesta: "Bot Empresarial: $400 USD creación + $50 USD/mes mantenimiento." },
          { numero: 3, texto: "📍 Ubicación", respuesta: "Atendemos de manera remota a todo el mundo." },
          { numero: 4, texto: "📞 Contacto", respuesta: "Puedes contactar al administrador directamente si necesitas asistencia personalizada." }
        ]
      },
      deteccionAutomatica: {
        migracion: ["visa", "papeles", "migra", "indocumentado"],
        abogados: ["abogado", "legal", "demanda"],
        accidente: ["accidente", "choque", "lesion"]
      },
      directorio: {
        migracion: [
          { nombre: "Abogado X", telefono: "123456789", especialidad: "Visas" }
        ]
      }
    };
    this.cooldowns = new Map();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        this.data = JSON.parse(raw);
      } else {
        this.guardarDatosSync();
      }
    } catch (error) {
      log.error('Error cargando respuestas.json', error);
    }
  }

  guardarDatosSync() {
    try {
      if (!fs.existsSync(path.dirname(DATA_FILE))) {
        fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2));
    } catch (error) {
      log.error('Error guardando respuestas.json', error);
    }
  }

  debeResponder(mensajeBody) {
    if (!this.data.activo || typeof mensajeBody !== 'string') return false;

    const bodyLower = mensajeBody.toLowerCase();

    // Check main trigger words
    if (this.data.palabrasActivacion.some(p => bodyLower.includes(p))) return true;

    // Check menu options (if body is just a number)
    const numero = parseInt(bodyLower.trim(), 10);
    if (!isNaN(numero) && this.data.menuPrincipal.opciones.some(o => o.numero === numero)) {
      return true;
    }

    return false;
  }

  _tieneCooldown(from) {
    if (!this.cooldowns.has(from)) return false;
    const lastTime = this.cooldowns.get(from);
    const now = Date.now();
    const dif = now - lastTime;
    return dif < (this.data.cooldownMinutos * 60 * 1000);
  }

  procesarMensaje(mensajeBody, from) {
    if (typeof mensajeBody !== 'string') return null;

    const bodyLower = mensajeBody.trim().toLowerCase();

    // Is it a direct menu selection?
    const numero = parseInt(bodyLower, 10);
    if (!isNaN(numero)) {
      const opcion = this.data.menuPrincipal.opciones.find(o => o.numero === numero);
      if (opcion) {
        return opcion.respuesta;
      }
    }

    // Is it an activation word?
    if (this.data.palabrasActivacion.some(p => bodyLower.includes(p))) {
        if (this._tieneCooldown(from)) {
            return null; // Ignore to prevent spam
        }

        this.cooldowns.set(from, Date.now());

        let menuTxt = `${this.data.menuPrincipal.saludo}\n\nResponde con el número de la opción deseada:\n`;
        this.data.menuPrincipal.opciones.forEach(o => {
            menuTxt += `${o.numero}. ${o.texto}\n`;
        });

        return menuTxt;
    }

    return null;
  }
}

export const respuestasAutomaticas = new RespuestasAutomaticas();
