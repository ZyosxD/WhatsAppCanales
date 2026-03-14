import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';
import { atomicWriteFileSync } from '../utils/fileUtils.js';

const DATA_FILE = 'data/leads.json';
const MAX_LENGTH = 500;

class FormulariosLeads {
  constructor() {
    this.formularios = [
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
                 { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono' },
                 { id: 'email', pregunta: '¿Cuál es tu *correo electrónico*?', tipo: 'texto', validacion: 'email' },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto' }
            ]
        },
        {
          id: 'migracion',
          nombre: '🛂 Formulario de Migración',
          campos: [
            { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
            { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono' },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
            { id: 'necesidad', pregunta: '¿Qué tipo de trámite necesitas?', tipo: 'texto' }
          ],
        },
        {
          id: 'accidente',
          nombre: '🚗 Formulario de Accidente',
          campos: [
            { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
            { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono' },
            { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente? (Aprox)', tipo: 'texto' },
            { id: 'lesiones', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'] }
          ],
        }
    ];
    this.sesiones = new Map();
    this.leads = [];
    this.cargarDatos();
  }

  cargarDatos() {
      // Load saved leads
      try {
          if (fs.existsSync(DATA_FILE)) {
              this.leads = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
          }
      } catch (e) { log.error('Error cargando leads', e); }

      // Could also load custom forms from file
  }

  guardarDatos() {
      try {
          atomicWriteFileSync(DATA_FILE, JSON.stringify(this.leads, null, 2));
      } catch (e) { log.error('Error guardando leads', e); }
  }

  tieneSesionActiva(from) {
      return this.sesiones.has(from);
  }

  async iniciarFormulario(from, formId, contacto) {
      const form = this.formularios.find(f => f.id === formId);
      if (!form) return "Formulario no encontrado.";

      this.sesiones.set(from, {
          formId,
          step: 0,
          respuestas: {},
          contacto: {
              whatsappId: from,
              nombre: contacto.pushname || 'Desconocido',
              numero: from.replace('@c.us', '')
          }
      });

      return `Has seleccionado: *${form.nombre}*\n\n${form.campos[0].pregunta}`;
  }

  getSesion(from) {
      return this.sesiones.get(from);
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];

      // Validate input (Basic)
      let respuesta = mensajeBody.trim();

      if (respuesta.length > MAX_LENGTH) {
          return `⚠️ Tu respuesta es muy larga (máximo ${MAX_LENGTH} caracteres). Por favor, envíala más corta.`;
      }

      if (campoActual.validacion === 'nombre') {
          if (respuesta.length < 3) {
              return "⚠️ Por favor, ingresa un nombre válido (mínimo 3 caracteres).";
          }
      } else if (campoActual.validacion === 'telefono') {
          const phoneRegex = /^[+]?[\d\s-]{7,15}$/;
          if (!phoneRegex.test(respuesta)) {
              return "⚠️ Por favor, ingresa un número de teléfono válido.";
          }
      } else if (campoActual.validacion === 'email') {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(respuesta)) {
              return "⚠️ Por favor, ingresa un correo electrónico válido.";
          }
      }

      if (campoActual.tipo === 'opcion') {
          // Check if number
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return `⚠️ Opción inválida. Por favor selecciona un número entre 1 y ${campoActual.opciones.length}.`;
              }
          } else if (!campoActual.opciones.map(o => o.toLowerCase()).includes(respuesta.toLowerCase())) {
               return `⚠️ Por favor, selecciona una de las opciones válidas o su número.`;
          }
      }

      sesion.respuestas[campoActual.id] = respuesta;
      sesion.step++;

      if (sesion.step < form.campos.length) {
          return form.campos[sesion.step].pregunta;
      } else {
          // Completed
          const lead = {
              id: `lead_${Date.now()}`,
              formulario: sesion.formId,
              datos: sesion.respuestas,
              contacto: sesion.contacto,
              fechaCaptura: new Date().toISOString(),
              estado: 'nuevo'
          };

          this.leads.push(lead);
          this.guardarDatos();
          this.sesiones.delete(from);

          await controlHumano.notificarNuevoLead(lead);

          return "✅ ¡Gracias! Hemos recibido tus datos. Un asesor te contactará pronto.";
      }
  }

  obtenerFormularios() {
      return this.formularios;
  }
}

export default new FormulariosLeads();
