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
            { id: 'telefono', pregunta: 'Por favor confirma tu *número de teléfono*:', tipo: 'texto', validacion: 'telefono', requerido: true },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
          ],
        },
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'telefono', pregunta: 'Por favor confirma tu *número de teléfono*:', tipo: 'texto', validacion: 'telefono', requerido: true },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
            ]
        },
        {
            id: 'accidente',
            nombre: '🚑 Reporte de Accidente',
            campos: [
                { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                { id: 'telefono', pregunta: 'Por favor confirma tu *número de teléfono*:', tipo: 'texto', validacion: 'telefono', requerido: true },
                { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente? (DD/MM/AAAA)', tipo: 'texto', requerido: true },
                { id: 'lesiones', pregunta: '¿Hubo lesiones personales?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true },
                { id: 'descripcion', pregunta: 'Describe brevemente lo sucedido:', tipo: 'texto', requerido: true }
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

      // Could also load custom forms from file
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

      // Validation by type
      if (campoActual.validacion) {
          let valido = true;
          let msgError = 'Formato no válido.';

          if (campoActual.validacion === 'nombre') {
              if (respuesta.length < 3 || !/^[a-zA-ZñÑáéíóúÁÉÍÓÚ\s\.]+$/.test(respuesta)) {
                  valido = false;
                  msgError = 'Por favor ingresa un nombre válido (solo letras).';
              }
          } else if (campoActual.validacion === 'telefono') {
              // Min 7 digits, allow +, -, space, ()
              if (!/^[\d\+\-\s\(\)]{7,}$/.test(respuesta)) {
                  valido = false;
                  msgError = 'Por favor ingresa un teléfono válido (mínimo 7 dígitos).';
              }
          } else if (campoActual.validacion === 'email') {
               if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respuesta)) {
                  valido = false;
                  msgError = 'Por favor ingresa un email válido.';
              }
          }

          if (!valido) {
              return `❌ ${msgError}\n\n${campoActual.pregunta}`;
          }
      }

      // Option validation
      if (campoActual.tipo === 'opcion') {
          let opcionValida = false;

          // Check by number
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
                  opcionValida = true;
              }
          } else {
              // Check by text match
              const match = campoActual.opciones.find(o => o.toLowerCase() === respuesta.toLowerCase());
              if (match) {
                  respuesta = match;
                  opcionValida = true;
              }
          }

          if (!opcionValida) {
              return `❌ Opción no válida. Por favor responde con el número de la opción.\n\n${campoActual.pregunta}`;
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
