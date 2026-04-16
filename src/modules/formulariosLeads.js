import fs from 'fs';
import path from 'path';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';
const MAX_LENGTH = 500;

class FormulariosLeads {
  constructor() {
    this.leads = [];
    this.sesiones = new Map();
    this.colaEscritura = Promise.resolve();

    // Formularios base
    this.formularios = [
      {
        id: 'general',
        nombre: '📋 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'necesidad', pregunta: '¿En qué podemos ayudarte hoy?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa', 'Otro'], requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚗 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'lesiones', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true }
        ]
      }
    ];

    this.formulariosMap = new Map();
    this.formularios.forEach(f => this.formulariosMap.set(f.id, f));

    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.cargarLeads();
  }

  cargarLeads() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.leads = JSON.parse(data);
      }
    } catch (error) {
      log.error('Error cargando leads', error.message);
    }
  }

  async guardarLeads() {
    this.colaEscritura = this.colaEscritura.then(async () => {
        try {
            await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
        } catch (error) {
            log.error('Error guardando leads', error.message);
        }
    });
    return this.colaEscritura;
  }

  obtenerFormularios() {
      return this.formularios;
  }

  tieneSesionActiva(from) {
      return this.sesiones.has(from) && !this.sesiones.get(`${from}_selecting_form`);
  }

  validarRespuesta(texto, tipoValidacion, opciones) {
      if (!texto) return false;
      if (texto.length > MAX_LENGTH) return false;

      const txt = texto.trim();

      if (tipoValidacion === 'nombre') {
          return txt.length >= 3;
      }
      if (tipoValidacion === 'telefono') {
          // Requires at least 7 digits
          return /^\+?[\d\s-]{7,20}$/.test(txt);
      }
      if (tipoValidacion === 'email') {
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(txt);
      }
      if (opciones) {
          const num = parseInt(txt);
          return num > 0 && num <= opciones.length;
      }
      return txt.length > 0;
  }

  async iniciarFormulario(from, formId, contacto) {
      const form = this.formulariosMap.get(formId);
      if (!form) return "Formulario no encontrado.";

      const sesion = {
          formId,
          paso: 0,
          datos: {},
          contacto: {
              numero: from.replace('@c.us', ''),
              nombre: contacto ? (contacto.pushname || 'Usuario') : 'Usuario',
              whatsappId: from
          }
      };

      this.sesiones.set(from, sesion);
      this.sesiones.delete(`${from}_selecting_form`);

      return `¡Genial! Has seleccionado ${form.nombre}. Te haré unas preguntas rápidas.\n\n` + form.campos[0].pregunta;
  }

  async procesarRespuesta(from, body) {
      if (!this.sesiones.has(from)) return null;

      const sesion = this.sesiones.get(from);
      const form = this.formulariosMap.get(sesion.formId);
      const campo = form.campos[sesion.paso];

      if (!this.validarRespuesta(body, campo.validacion, campo.opciones)) {
          return `⚠️ Respuesta inválida. Por favor, intenta de nuevo.\n\n${campo.pregunta}`;
      }

      // Guardar respuesta
      if (campo.opciones) {
          const idx = parseInt(body.trim()) - 1;
          sesion.datos[campo.id] = campo.opciones[idx];
      } else {
          sesion.datos[campo.id] = body.trim();
      }

      sesion.paso++;

      // Fin del formulario
      if (sesion.paso >= form.campos.length) {
          const nuevoLead = {
              id: `lead_${Date.now()}`,
              formulario: form.id,
              datos: sesion.datos,
              contacto: sesion.contacto,
              fechaCaptura: new Date().toISOString(),
              estado: 'nuevo'
          };

          this.leads.push(nuevoLead);
          await this.guardarLeads();
          this.sesiones.delete(from);

          // Notificar admin (async, handled by controlHumano)
          controlHumano.notificarNuevoLead(nuevoLead).catch(e => log.error('Error notificando lead', e.message));

          return "✅ ¡Gracias! Hemos recibido tu información. Un agente te contactará pronto.";
      }

      // Siguiente pregunta
      const siguienteCampo = form.campos[sesion.paso];
      return siguienteCampo.pregunta;
  }
}

export default new FormulariosLeads();
