import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { formulariosLeads } from './formulariosLeads.js';

class RespuestasAutomaticas {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'respuestas.json');
    this.config = this.cargarConfiguracion();
    this.cooldowns = new Map();
  }

  cargarConfiguracion() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando respuestas automáticas', error);
    }

    return {
      activo: true,
      palabrasActivacion: ["hola", "menu", "info", "buenos dias", "buenas tardes"],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: "¡Hola! 👋 Bienvenido a *[Empresa]*",
        opciones: [
          { numero: 1, texto: "📋 Información", respuesta: "Aquí tienes información sobre nuestros servicios..." },
          { numero: 2, texto: "💰 Precios", respuesta: "Nuestros precios son..." },
          { numero: 3, texto: "📍 Ubicación", respuesta: "Estamos en la calle..." },
          { numero: 4, texto: "📞 Contacto", respuesta: "Puedes llamarnos al..." }
        ]
      },
      deteccionAutomatica: {
        migracion: ["visa", "papeles", "migra", "indocumentado"],
        abogados: ["abogado", "legal", "demanda"],
        accidente: ["accidente", "choque", "lesion"]
      },
      directorio: {
        migracion: [
          { nombre: "Abogado Especialista", telefono: "1234567890", especialidad: "Visas" }
        ],
        abogados: [
          { nombre: "Buffet Legal", telefono: "0987654321", especialidad: "Civil" }
        ]
      }
    };
  }

  async guardarConfiguracion() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      await fs.promises.writeFile(this.filePath, JSON.stringify(this.config, null, 2));
    } catch (error) {
      log.error('Error guardando respuestas automáticas', error);
    }
  }

  debeResponder(textoMensaje) {
    if (!this.config.activo || typeof textoMensaje !== 'string') return false;

    const texto = textoMensaje.toLowerCase().trim();

    // Check keywords for activation
    if (this.config.palabrasActivacion.some(p => texto === p || texto.startsWith(p + ' '))) return true;

    // Check numeric choice
    if (!isNaN(parseInt(texto)) && parseInt(texto) > 0 && parseInt(texto) <= this.config.menuPrincipal.opciones.length + 1) return true; // +1 to include Option 5

    // Check directory keywords
    for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
      if (palabras.some(p => texto.includes(p))) return true;
    }

    return false;
  }

  estaEnCooldown(whatsappId) {
    const ultimo = this.cooldowns.get(whatsappId);
    if (!ultimo) return false;
    return Date.now() - ultimo < this.config.cooldownMinutos * 60 * 1000;
  }

  procesarMensaje(mensaje, contacto) {
    if (typeof mensaje.body !== 'string') return null;
    const texto = mensaje.body.toLowerCase().trim();
    const isNumber = !isNaN(parseInt(texto)) && parseInt(texto) > 0 && parseInt(texto) <= this.config.menuPrincipal.opciones.length + 1;

    // Cooldown check
    if (!isNumber && this.estaEnCooldown(mensaje.from)) return null;

    if (!isNumber) {
      // Check directory keywords
      for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
        if (palabras.some(p => texto.includes(p))) {
          const directorio = this.config.directorio[categoria];
          if (directorio && directorio.length > 0) {
            this.cooldowns.set(mensaje.from, Date.now());
            let respuesta = `📋 *Directorio - ${categoria.toUpperCase()}*\n\n`;
            directorio.forEach(c => {
              respuesta += `👤 *${c.nombre}*\n`;
              respuesta += `📞 Teléfono: ${c.telefono}\n`;
              if (c.especialidad) respuesta += `⭐ Especialidad: ${c.especialidad}\n`;
              respuesta += `\n`;
            });
            return respuesta;
          }
        }
      }

      // Check menu activation
      if (this.config.palabrasActivacion.some(p => texto === p || texto.startsWith(p + ' '))) {
        this.cooldowns.set(mensaje.from, Date.now());

        let respuesta = `${this.config.menuPrincipal.saludo}\n\n`;
        this.config.menuPrincipal.opciones.forEach(opcion => {
          respuesta += `${opcion.numero}. ${opcion.texto}\n`;
        });
        respuesta += `\n*5. Dejar mis datos para un asesor*\n\nPor favor, responde con el número de la opción deseada.`;
        return respuesta;
      }
    } else {
      const num = parseInt(texto);
      if (num === 5) {
        return formulariosLeads.iniciarFormulario(mensaje.from, 'general', contacto);
      }

      const opcion = this.config.menuPrincipal.opciones.find(o => o.numero === num);
      if (opcion) {
        return opcion.respuesta;
      }
    }

    return null;
  }
}

export const respuestasAutomaticas = new RespuestasAutomaticas();
