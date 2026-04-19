import fs from 'fs';
import path from 'path';
import { controlHumano } from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';

export class FormulariosLeads {
  constructor() {
    this.formularios = [
        {
          id: 'migracion',
          nombre: '🛂 Formulario de Migración',
          campos: [
            { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
          ],
        },
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
            ]
        },
        {
            id: 'accidente',
            nombre: '🚗 Formulario de Accidente',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'telefono', pregunta: '¿Cuál es tu número de teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true }
            ]
        }
    ];
    this.formulariosMap = new Map(this.formularios.map(f => [f.id, f]));
    this.sesiones = new Map();
    this.leads = [];
    this.colaEscritura = Promise.resolve();

    const dataDir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.cargarDatos();
  }

  cargarDatos() {
      try {
          if (fs.existsSync(DATA_FILE)) {
              this.leads = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
          }
      } catch (e) { log.error('Error cargando leads', e); }
  }

  guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(() => {
          return fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
      }).catch(e => log.error('Error guardando leads', e));
      return this.colaEscritura;
  }

  tieneSesionActiva(from) {
      return this.sesiones.has(from);
  }

  async iniciarFormulario(from, formId, contacto) {
      const form = this.formulariosMap.get(formId);
      if (!form) return "Formulario no encontrado.";

      let pushname = 'Desconocido';
      if (contacto && contacto.pushname) pushname = contacto.pushname;

      this.sesiones.set(from, {
          formId,
          step: 0,
          respuestas: {},
          contacto: {
              whatsappId: from,
              nombre: pushname,
              numero: from.replace('@c.us', '')
          }
      });

      return `Has seleccionado: *${form.nombre}*\n\n${form.campos[0].pregunta}`;
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formulariosMap.get(sesion.formId);
      const campoActual = form.campos[sesion.step];

      // Validate input MAX_LENGTH
      let respuesta = mensajeBody.trim();
      if (respuesta.length > 500) {
          respuesta = respuesta.substring(0, 500);
      }

      // Regex validations
      if (campoActual.validacion === 'nombre' && respuesta.length < 3) {
          return `El nombre debe tener al menos 3 caracteres. Intenta de nuevo:\n\n${campoActual.pregunta}`;
      }
      if (campoActual.validacion === 'telefono' && !/^\+?\d{8,15}$/.test(respuesta.replace(/\s+/g, ''))) {
          return `El teléfono no parece válido. Intenta de nuevo:\n\n${campoActual.pregunta}`;
      }
      if (campoActual.validacion === 'email' && !/^\S+@\S+\.\S+$/.test(respuesta)) {
          return `El correo no parece válido. Intenta de nuevo:\n\n${campoActual.pregunta}`;
      }

      if (campoActual.tipo === 'opcion') {
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return `Opción inválida. Selecciona un número válido:\n\n${campoActual.pregunta}`;
              }
          } else {
               // Try to match option text loosely
               const matched = campoActual.opciones.find(o => o.toLowerCase() === respuesta.toLowerCase());
               if (matched) {
                   respuesta = matched;
               } else {
                   return `Selecciona una de las opciones numéricas:\n\n${campoActual.pregunta}`;
               }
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
          await this.guardarDatos();
          this.sesiones.delete(from);

          await controlHumano.notificarNuevoLead(lead);

          return "✅ ¡Gracias! Hemos recibido tus datos. Un asesor te contactará pronto.";
      }
  }

  obtenerFormularios() {
      return this.formularios; // Keep array compatibility
  }
}

export const formulariosLeads = new FormulariosLeads();
