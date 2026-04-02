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
            { id: 'telefono', pregunta: '¿Cuál es tu número de teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
          ],
        },
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'email', pregunta: '¿Cuál es tu correo electrónico?', tipo: 'texto', validacion: 'email', requerido: true },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
            ]
        }
    ];
    this.sesiones = new Map();
    this.leads = [];
    this.colaEscritura = Promise.resolve();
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

  async guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(async () => {
          try {
              await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
          } catch (e) { log.error('Error guardando leads', e); }
      });
      return this.colaEscritura;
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

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];

      // Validate input
      let respuesta = mensajeBody.trim();

      if (respuesta.length > 500) {
          return '❌ La respuesta es demasiado larga (máximo 500 caracteres). Por favor, intenta de nuevo.\n\n' + campoActual.pregunta;
      }

      if (campoActual.validacion === 'nombre' && respuesta.length < 3) {
          return '❌ El nombre debe tener al menos 3 caracteres.\n\n' + campoActual.pregunta;
      }

      if (campoActual.validacion === 'telefono') {
          const phoneRegex = /^\+?[\d\s-]{7,15}$/;
          if (!phoneRegex.test(respuesta)) {
              return '❌ Por favor ingresa un número de teléfono válido.\n\n' + campoActual.pregunta;
          }
      }

      if (campoActual.validacion === 'email') {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(respuesta)) {
              return '❌ Por favor ingresa un correo electrónico válido.\n\n' + campoActual.pregunta;
          }
      }

      if (campoActual.tipo === 'opcion') {
          // Check if number
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return '❌ Opción inválida.\n\n' + campoActual.pregunta;
              }
          } else if (!campoActual.opciones.map(o => o.toLowerCase()).includes(respuesta.toLowerCase())) {
               return '❌ Opción inválida.\n\n' + campoActual.pregunta;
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
      return this.formularios;
  }
}

export default new FormulariosLeads();
