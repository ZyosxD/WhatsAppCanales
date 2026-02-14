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
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto' }
            ]
        },
        {
            id: 'accidente',
            nombre: '🚑 Formulario de Accidente',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
                 { id: 'telefono', pregunta: '¿Tu número de teléfono?', tipo: 'texto', validacion: 'telefono' },
                 { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente?', tipo: 'texto' }
            ]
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

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];

      // Validate input
      let respuesta = mensajeBody.trim();
      let error = null;

      if (campoActual.tipo === 'opcion') {
          // Check if number
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  error = '❌ Opción no válida. Selecciona un número de la lista.';
              }
          } else if (!campoActual.opciones.includes(respuesta)) {
              // Try to fuzzy match or just reject?
              // Let's reject if not exact match (ignoring case maybe?)
              const found = campoActual.opciones.find(o => o.toLowerCase() === respuesta.toLowerCase());
              if (found) respuesta = found;
              else error = '❌ Opción no válida. Selecciona un número de la lista.';
          }
      }

      if (!error && campoActual.validacion) {
          switch (campoActual.validacion) {
              case 'nombre':
                  if (respuesta.length < 3) error = '❌ El nombre debe tener al menos 3 letras.';
                  break;
              case 'telefono':
                  if (!/^[\d\s\-\+\(\)]+$/.test(respuesta) || respuesta.length < 7) {
                      error = '❌ Por favor ingresa un número de teléfono válido.';
                  }
                  break;
              case 'email':
                   if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respuesta)) {
                       error = '❌ Por favor ingresa un correo electrónico válido.';
                   }
                   break;
          }
      }

      if (error) {
          return `${error}\n\n${campoActual.pregunta}`;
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
