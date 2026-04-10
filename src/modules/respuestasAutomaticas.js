import fs from 'fs';
import log from '../utils/logger.js';

const DATA_FILE = 'data/respuestas.json';

class RespuestasAutomaticas {
  constructor() {
    this.config = {
      activo: true,
      palabrasActivacion: ["hola", "menu", "info", "buenos dias"],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: "¡Hola! 👋 Bienvenido a *[Empresa]*",
        opciones: [
          { numero: 1, texto: "📋 Información", respuesta: "Ofrecemos servicios de alta calidad..." },
          { numero: 2, texto: "💰 Precios", respuesta: "Nuestros precios empiezan desde..." },
          { numero: 3, texto: "📍 Ubicación", respuesta: "Nos encontramos en la calle principal..." },
          { numero: 4, texto: "📞 Contacto", respuesta: "Puedes contactarnos al número..." }
        ]
      },
      deteccionAutomatica: {
        migracion: ["visa", "papeles", "migra", "indocumentado"],
        abogados: ["abogado", "legal", "demanda"],
        accidente: ["accidente", "choque", "lesion"]
      },
      directorio: {
        migracion: [
          { nombre: "Abogado X", telefono: "123", especialidad: "Visas" }
        ],
        abogados: [],
        accidente: []
      }
    };
    this.cooldowns = new Map();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (!fs.existsSync('data')) {
          fs.mkdirSync('data');
      }
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        if (data.trim()) {
             const json = JSON.parse(data);
             this.config = { ...this.config, ...json };
        }
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando respuestas automáticas', error);
    }
  }

  guardarDatos() {
      try {
          this.colaEscritura = (this.colaEscritura || Promise.resolve()).then(async () => {
             await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.config, null, 2));
          });
      } catch (error) {
          log.error('Error guardando respuestas', error);
      }
  }

  debeResponder(texto, from) {
      if (!this.config.activo) return false;
      if (typeof texto !== 'string') return false;

      // Cooldown check
      const lastTime = this.cooldowns.get(from);
      if (lastTime) {
          const diffMin = (Date.now() - lastTime) / 60000;
          if (diffMin < this.config.cooldownMinutos) {
              return false;
          }
      }

      const txtLower = texto.toLowerCase();

      const isActivador = this.config.palabrasActivacion.some(p => txtLower.includes(p));
      if (isActivador) return true;

      for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
          if (palabras.some(p => txtLower.includes(p))) return true;
      }

      // Check for numeric menu option selection
      if (/^\d+$/.test(txtLower)) {
         return true;
      }

      return false;
  }

  procesarMensaje(texto, from) {
      const txtLower = texto.toLowerCase();

      // Detección automática de categoría
      for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
          if (palabras.some(p => txtLower.includes(p))) {
              this.cooldowns.set(from, Date.now());
              let resp = `Hemos detectado que te interesa: *${categoria}*\n\nAquí tienes nuestro directorio:\n`;
              const directorio = this.config.directorio[categoria];
              if (directorio && directorio.length > 0) {
                  directorio.forEach(c => {
                      resp += `- ${c.nombre} (${c.especialidad}): ${c.telefono}\n`;
                  });
              } else {
                  resp += "No hay contactos disponibles actualmente en esta categoría.";
              }
              return resp;
          }
      }

      // Numeric menu choice
      if (/^\d+$/.test(txtLower)) {
          const option = parseInt(txtLower);
          const found = this.config.menuPrincipal.opciones.find(o => o.numero === option);
          if (found) {
               return found.respuesta;
          }
      }

      // Menu activators
      const isActivador = this.config.palabrasActivacion.some(p => txtLower.includes(p));
      if (isActivador) {
          this.cooldowns.set(from, Date.now());
          let menu = `${this.config.menuPrincipal.saludo}\n\n`;
          this.config.menuPrincipal.opciones.forEach(o => {
              menu += `${o.numero}. ${o.texto}\n`;
          });
          menu += `\nResponde con el número de la opción deseada.`;
          return menu;
      }

      return null;
  }
}

export default new RespuestasAutomaticas();
