import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';

const DATA_FILE = 'data/respuestas.json';

class RespuestasAutomaticas {
  constructor() {
    this.config = {
      activo: true,
      palabrasActivacion: ['hola', 'menu', 'info', 'buenos dias'],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: "¡Hola! 👋 Bienvenido a *Bot Empresarial*",
        opciones: [
          { numero: 1, texto: "📋 Información", respuesta: "Ofrecemos servicios de alta calidad..." },
          { numero: 2, texto: "💰 Precios", respuesta: "Nuestros planes comienzan en $50 USD/mes..." },
          { numero: 3, texto: "📍 Ubicación", respuesta: "Nos encontramos en 123 Calle Principal, Ciudad..." },
          { numero: 4, texto: "📞 Contacto", respuesta: "Puedes contactarnos al 555-1234." }
        ]
      },
      deteccionAutomatica: {
        migracion: ['visa', 'papeles', 'migra', 'indocumentado'],
        abogados: ['abogado', 'legal', 'demanda'],
        accidente: ['accidente', 'choque', 'lesion']
      },
      directorio: {
        migracion: [
          { nombre: "Abogado X", telefono: "123", especialidad: "Visas" }
        ]
      }
    };

    this.cooldowns = new Map();
    this.colaEscritura = Promise.resolve();

    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.config = { ...this.config, ...JSON.parse(data) };
      }
    } catch (error) {
      log.error('Error cargando respuestas automáticas', error.message);
    }
  }

  async guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(async () => {
          try {
              await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.config, null, 2));
          } catch (error) {
              log.error('Error guardando respuestas automáticas', error.message);
          }
      });
      return this.colaEscritura;
  }

  debeResponder(texto, from) {
      if (!this.config.activo || !texto) return false;
      const lower = texto.toLowerCase();

      // Check cooldown
      const ultimo = this.cooldowns.get(from);
      if (ultimo) {
          const diffMinutos = (Date.now() - ultimo) / 60000;
          if (diffMinutos < this.config.cooldownMinutos) {
              return false;
          }
      }

      // Exact menu option check (numbers)
      if (/^\d+$/.test(lower.trim())) {
          return true;
      }

      // Keyword check
      const activa = this.config.palabrasActivacion.some(p => lower.includes(p));
      const autoCat = Object.values(this.config.deteccionAutomatica).some(cat => cat.some(word => lower.includes(word)));

      return activa || autoCat;
  }

  procesarMensaje(texto, from) {
      const lower = texto.toLowerCase().trim();
      this.cooldowns.set(from, Date.now());

      // 1. Is it a number selection for the main menu?
      if (/^\d+$/.test(lower)) {
          const optIndex = parseInt(lower) - 1;
          const opciones = this.config.menuPrincipal.opciones;
          if (optIndex >= 0 && optIndex < opciones.length) {
              return opciones[optIndex].respuesta;
          }
      }

      // 2. Deteccion automatica (categorias)
      for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
          if (palabras.some(p => lower.includes(p))) {
              const directorio = this.config.directorio[categoria];
              if (directorio && directorio.length > 0) {
                  let res = `Detectamos que buscas ayuda sobre *${categoria}*. Aquí tienes nuestros especialistas:\n\n`;
                  directorio.forEach(c => {
                      res += `👤 ${c.nombre} (${c.especialidad})\n📞 wa.me/${c.telefono.replace(/\D/g,'')}\n\n`;
                  });
                  return res;
              }
          }
      }

      // 3. Main Menu fallback
      let menuTxt = `${this.config.menuPrincipal.saludo}\n\n`;
      this.config.menuPrincipal.opciones.forEach(opt => {
          menuTxt += `${opt.numero}. ${opt.texto}\n`;
      });
      menuTxt += `\nResponde con el número de la opción que deseas.`;

      return menuTxt;
  }
}

export default new RespuestasAutomaticas();
