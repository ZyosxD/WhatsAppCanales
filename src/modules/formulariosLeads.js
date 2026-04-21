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
          ],
        },
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto' },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto' }
            ]
        }
    ];
    this.sesiones = new Map();
    this.leads = [];
    this.formulariosMap = new Map(this.formularios.map(f => [f.id, f]));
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
          fs.writeFileSync(DATA_FILE, JSON.stringify(this.leads, null, 2));
      } catch (e) { log.error('Error guardando leads', e); }
  }

  tieneSesionActiva(from) {
      return this.sesiones.has(from) && typeof this.sesiones.get(from) === 'object' && this.sesiones.get(from) !== true;
  }

  async iniciarFormulario(from, formId, contacto) {
      const form = this.formulariosMap.get(formId);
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
      if (!sesion || sesion === true) return null;

      const form = this.formulariosMap.get(sesion.formId);
      const campoActual = form.campos[sesion.step];

      let respuesta = mensajeBody.trim();

      // Enforce 500 characters limit
      if (respuesta.length > 500) {
         return "❌ Tu respuesta es demasiado larga. Por favor, usa menos de 500 caracteres.";
      }

      if (campoActual.tipo === 'opcion') {
          // Check if number
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return "❌ Opción inválida. Intenta nuevamente.";
              }
          } else if (!campoActual.opciones.includes(respuesta)) {
              return "❌ Opción inválida. Intenta nuevamente.";
          }
      } else if (campoActual.tipo === 'texto') {
          if (campoActual.validacion === 'nombre' && respuesta.length < 3) {
              return "❌ El nombre debe tener al menos 3 caracteres.";
          }
          if (campoActual.validacion === 'telefono' && !/^\+?\d{8,15}$/.test(respuesta)) {
              return "❌ Número de teléfono inválido. Usa solo números.";
          }
          if (campoActual.validacion === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respuesta)) {
              return "❌ Correo electrónico inválido.";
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
