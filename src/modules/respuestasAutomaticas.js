import fs from 'fs';
import whatsappClient from './whatsappClient.js';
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
          { "numero": 1, "texto": "📋 Información", "respuesta": "Somos una empresa dedicada a..." },
          { "numero": 2, "texto": "💰 Precios", "respuesta": "Nuestros precios son..." },
          { "numero": 3, "texto": "📍 Ubicación", "respuesta": "Estamos ubicados en..." },
          { "numero": 4, "texto": "📞 Contacto", "respuesta": "Contáctanos al..." }
        ]
      },
      deteccionAutomatica: {
        migracion: ["visa", "papeles", "migra", "indocumentado"],
        abogados: ["abogado", "legal", "demanda"],
        accidente: ["accidente", "choque", "lesion"]
      },
      directorio: {
        migracion: [
          { "nombre": "Abogado X", "telefono": "123", "especialidad": "Visas" }
        ]
      }
    };
    this.cooldowns = new Map();
    this.cargarConfiguracion();
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.config = JSON.parse(data);
      } else {
        // Save default config if not exists
        this.guardarConfiguracion();
      }
    } catch (error) {
      log.error('Error cargando configuración de respuestas', error);
    }
  }

  async guardarConfiguracion() {
    try {
      await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando configuración de respuestas', error);
    }
  }

  debeResponder(mensajeBody, from) {
    if (!this.config.activo) return false;

    const body = mensajeBody.toLowerCase().trim();

    // Check if it is a number option
    if (/^\d+$/.test(body)) {
        const num = parseInt(body);
        if (this.config.menuPrincipal.opciones.some(o => o.numero === num)) {
             return true;
        }
    }

    // Check cooldown
    const lastTime = this.cooldowns.get(from);
    if (lastTime) {
        const diff = Date.now() - lastTime;
        if (diff < this.config.cooldownMinutos * 60 * 1000) {
            return false;
        }
    }

    // Check activation words
    if (this.config.palabrasActivacion.some(p => body.includes(p))) {
        return true;
    }

    // Check automatic detection
    for (const key in this.config.deteccionAutomatica) {
        if (this.config.deteccionAutomatica[key].some(p => body.includes(p))) {
            return true;
        }
    }

    return false;
  }

  procesarMensaje(mensajeBody, from) {
      const body = mensajeBody.toLowerCase().trim();

      // Check number option
      if (/^\d+$/.test(body)) {
          const num = parseInt(body);
          if (this.config.menuPrincipal.opciones.some(o => o.numero === num)) {
              // Bypassing cooldown update for menu selections
          } else {
              this.cooldowns.set(from, Date.now());
          }
      } else {
          this.cooldowns.set(from, Date.now());
      }

      // Check number option
      if (/^\d+$/.test(body)) {
          const num = parseInt(body);
          const opcion = this.config.menuPrincipal.opciones.find(o => o.numero === num);
          if (opcion) return opcion.respuesta;
      }

      // Check automatic detection first
      for (const key in this.config.deteccionAutomatica) {
          if (this.config.deteccionAutomatica[key].some(p => body.includes(p))) {
              const contactos = this.config.directorio[key];
              if (contactos && contactos.length > 0) {
                  let respuesta = `*Directorio de ${key.toUpperCase()}:*\n\n`;
                  contactos.forEach(c => {
                      respuesta += `👤 *${c.nombre}*\n📞 ${c.telefono}\n📝 ${c.especialidad}\n\n`;
                  });
                  return respuesta;
              }
          }
      }

      // Default menu
      let menu = `${this.config.menuPrincipal.saludo}\n\n`;
      this.config.menuPrincipal.opciones.forEach(op => {
          menu += `${op.numero}. ${op.texto}\n`;
      });
      menu += `\nEscribe el número de la opción deseada.`;

      return menu;
  }

  obtenerRespuestaOpcion(opcionNumero) {
      const opcion = this.config.menuPrincipal.opciones.find(o => o.numero === parseInt(opcionNumero));
      return opcion ? opcion.respuesta : null;
  }
}

export default new RespuestasAutomaticas();
