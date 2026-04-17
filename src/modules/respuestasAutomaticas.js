import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { formulariosLeads } from './formulariosLeads.js';

class RespuestasAutomaticas {
  constructor() {
    this.dataFile = path.resolve('data/respuestas.json');
    this.config = {
      activo: true,
      palabrasActivacion: ['hola', 'menu', 'info', 'buenos dias'],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: '¡Hola! 👋 Bienvenido a *[Empresa]*',
        opciones: [
          { numero: 1, texto: '📋 Información general', respuesta: 'Somos una empresa líder en servicios. ¿En qué podemos ayudarte?' },
          { numero: 2, texto: '📝 Dejar mis datos (Formularios)', respuesta: 'forms' },
          { numero: 3, texto: '📞 Hablar con un humano', respuesta: 'Por favor, escribe tu consulta y un asesor te responderá pronto. (Se te pausará el bot).' }
        ]
      },
      deteccionAutomatica: {
        migracion: ['visa', 'papeles', 'migra', 'indocumentado'],
        abogados: ['abogado', 'legal', 'demanda'],
        accidente: ['accidente', 'choque', 'lesion']
      },
      directorio: {
        migracion: [
          { nombre: 'Abogado X', telefono: '123', especialidad: 'Visas' }
        ]
      }
    };

    this.cooldowns = new Map();
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        this.config = JSON.parse(fileContent);
      } else {
        this.guardarDatos();
      }
    } catch (error) {
      log.error('Error cargando respuestas.json', error.message);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
        await fs.promises.writeFile(this.dataFile, JSON.stringify(this.config, null, 2), 'utf-8');
      } catch (error) {
        log.error('Error al guardar respuestas automáticas:', error.message);
      }
    });
    return this.colaEscritura;
  }

  debeResponder(texto) {
    if (!this.config.activo) return false;
    const lower = texto.toLowerCase();

    // Check main activation words
    if (this.config.palabrasActivacion.some(p => lower.includes(p))) {
      return true;
    }

    // Check categories
    for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
      if (palabras.some(p => lower.includes(p))) {
        return true;
      }
    }

    // Also check if they sent a number to navigate the menu
    const num = parseInt(texto.trim(), 10);
    if (!isNaN(num) && num > 0 && num <= this.config.menuPrincipal.opciones.length) {
      return true;
    }

    return false;
  }

  estaEnCooldown(from) {
    if (!this.cooldowns.has(from)) return false;

    const lastTime = this.cooldowns.get(from);
    const now = Date.now();
    const diffMin = (now - lastTime) / (1000 * 60);

    return diffMin < this.config.cooldownMinutos;
  }

  procesarMensaje(mensaje) {
    const from = mensaje.from;
    const body = mensaje.body.toLowerCase().trim();

    // Avoid responding if recently sent menu and just saying hi again
    if (this.estaEnCooldown(from) && this.config.palabrasActivacion.some(p => body.includes(p))) {
      return null;
    }

    // Number navigation
    const num = parseInt(body, 10);
    if (!isNaN(num)) {
      // Are they selecting a form? handled in index.js usually, but if not:
      const opcion = this.config.menuPrincipal.opciones.find(o => o.numero === num);
      if (opcion) {
        if (opcion.respuesta === 'forms') {
          // Instruct index.js to handle forms selection by returning a special payload
          // Or just return the forms menu here
          formulariosLeads.sesiones.set(`${from}_selecting_form`, true);
          let formsMenu = 'Por favor selecciona el formulario que deseas llenar:\n';
          formulariosLeads.obtenerFormularios().forEach((f, i) => {
            formsMenu += `${i + 1}. ${f.nombre}\n`;
          });
          return formsMenu;
        }
        return opcion.respuesta;
      }
    }

    // Check Auto Detection categories
    for (const [categoria, palabras] of Object.entries(this.config.deteccionAutomatica)) {
      if (palabras.some(p => body.includes(p))) {
        // Find contacts in directory for this category
        const contactos = this.config.directorio[categoria] || [];
        if (contactos.length > 0) {
          let res = `Parece que buscas información sobre *${categoria}*. Aquí tienes algunos contactos útiles:\n\n`;
          contactos.forEach(c => {
            res += `👤 ${c.nombre}\n📞 ${c.telefono}\n⭐ ${c.especialidad}\n\n`;
          });
          this.cooldowns.set(from, Date.now());
          return res;
        }
      }
    }

    // Default: Show Menu
    this.cooldowns.set(from, Date.now());
    let menu = `${this.config.menuPrincipal.saludo}\n\n`;
    this.config.menuPrincipal.opciones.forEach(o => {
      menu += `${o.numero}. ${o.texto}\n`;
    });
    menu += '\nEscribe el número de la opción deseada.';

    return menu;
  }
}

export const respuestasAutomaticas = new RespuestasAutomaticas();
