import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';

class FormulariosLeads {
  constructor() {
    this.formularios = [
        {
          id: 'migracion',
          nombre: '🛂 Formulario de Migración',
          campos: [
            { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
            { id: 'telefono', pregunta: '¿Cuál es tu número de teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true }
          ],
        },
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto' },
                 { id: 'email', pregunta: '¿Tu correo electrónico?', tipo: 'texto', validacion: 'email' }
            ]
        }
    ];
    this.sesiones = new Map();
    this.leads = [];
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
      try {
          fs.writeFileSync(DATA_FILE, JSON.stringify(this.leads, null, 2));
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

  validarRespuesta(tipo, validacion, respuesta) {
      if (!respuesta) return false;
      if (respuesta.length > 500) return 'La respuesta es demasiado larga (máx 500 caracteres).';

      if (tipo === 'opcion') {
          // Already handled in procesarRespuesta logic for options
          return true;
      }

      if (validacion === 'telefono') {
          // Regex for phone: + and digits, 7-15 chars
          if (!/^\+?\d{7,15}$/.test(respuesta.replace(/\s/g, ''))) {
              return 'Por favor, ingresa un número de teléfono válido (ej: 5551234567).';
          }
      }

      if (validacion === 'email') {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respuesta)) {
              return 'Por favor, ingresa un correo electrónico válido.';
          }
      }

      if (validacion === 'nombre') {
          if (respuesta.length < 3) {
              return 'El nombre es muy corto.';
          }
      }

      return true;
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];

      let respuesta = mensajeBody.trim();

      // Logic for Options
      if (campoActual.tipo === 'opcion') {
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return "Opción no válida. Por favor escribe el número de la opción.";
              }
          } else {
              // Check if text matches option
              const match = campoActual.opciones.find(o => o.toLowerCase() === respuesta.toLowerCase());
              if (match) respuesta = match;
              else return "Opción no válida. Por favor escribe el número de la opción.";
          }
      }

      // Validation
      const validacion = this.validarRespuesta(campoActual.tipo, campoActual.validacion, respuesta);
      if (validacion !== true) {
          return `❌ ${validacion}\n\n${campoActual.pregunta}`;
      }

      sesion.respuestas[campoActual.id] = respuesta;
      sesion.step++;

      if (sesion.step < form.campos.length) {
          return form.campos[sesion.step].pregunta;
      } else {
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
