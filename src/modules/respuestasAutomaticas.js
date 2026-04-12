import fs from 'fs/promises';
import { log } from '../utils/logger.js';

class RespuestasAutomaticas {
  constructor() {
    this.dataFile = 'data/respuestas.json';
    this.config = {
      activo: true,
      palabrasActivacion: [],
      cooldownMinutos: 2,
      menuPrincipal: {
        saludo: "¡Hola!",
        opciones: []
      },
      deteccionAutomatica: {},
      directorio: {}
    };
    this.sesionesCooldown = new Map();
    this.colaEscritura = Promise.resolve();
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      this.config = JSON.parse(data);
    } catch (error) {
      log.error('Error inicializando respuestas automáticas', error);
    }
  }

  debeResponder(texto) {
    if (!this.config.activo || !texto || typeof texto !== 'string') return false;
    const txtLower = texto.toLowerCase().trim();
    return this.config.palabrasActivacion.some(p => txtLower === p || txtLower.includes(p));
  }

  procesarMensaje(mensaje) {
    if (!this.config.activo) return null;

    // Check cooldown
    const ahora = Date.now();
    const ultimoAviso = this.sesionesCooldown.get(mensaje.from);
    if (ultimoAviso && (ahora - ultimoAviso) < this.config.cooldownMinutos * 60000) {
      return null; // Aún en cooldown
    }

    this.sesionesCooldown.set(mensaje.from, ahora);

    let respuesta = `${this.config.menuPrincipal.saludo}\n\n`;
    for (const opc of this.config.menuPrincipal.opciones) {
      respuesta += `${opc.numero}. ${opc.texto}\n`;
    }
    respuesta += `\nEscribe el número de la opción que deseas consultar o responde a nuestras preguntas para más información.`;

    return respuesta;
  }
}

export const respuestasAutomaticas = new RespuestasAutomaticas();
