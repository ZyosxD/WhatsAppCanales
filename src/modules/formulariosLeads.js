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
            { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*? (10 dígitos)', tipo: 'texto', validacion: 'telefono', requerido: true },
            { id: 'email', pregunta: '¿Cuál es tu correo electrónico?', tipo: 'texto', validacion: 'email', requerido: false },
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
            nombre: '🚗 Reporte de Accidente',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente? (ej. Ayer, 10 de Enero)', tipo: 'texto', requerido: true },
                 { id: 'lesion', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true }
            ]
        }
    ];
    this.sesiones = new Map();
    this.leads = [];
    this.colaEscritura = Promise.resolve();
    this.cargarDatos();
  }

  cargarDatos() {
      try {
          if (fs.existsSync(DATA_FILE)) {
              this.leads = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
          }
      } catch (e) { log.error('Error cargando leads', e); }
  }

  async guardarDatos() {
      this.colaEscritura = this.colaEscritura.then(async () => {
          try {
              await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
          } catch (e) {
              log.error('Error guardando leads', e);
          }
      }).catch(err => {
          log.error('Error en cola escritura (leads)', err);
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

  validarRespuesta(respuesta, tipoValidacion) {
      if (respuesta.length > 500) return false;

      switch(tipoValidacion) {
          case 'nombre':
              return respuesta.trim().length >= 3;
          case 'telefono':
              const phoneRegex = /^\+?[\d\s-]{10,15}$/;
              return phoneRegex.test(respuesta.trim());
          case 'email':
              const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
              return emailRegex.test(respuesta.trim());
          default:
              return true;
      }
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];

      let respuesta = mensajeBody.trim();

      if (respuesta.length > 500) {
          return "La respuesta es demasiado larga. Por favor, resume tu respuesta e inténtalo de nuevo (Máx 500 caracteres).";
      }

      if (campoActual.tipo === 'opcion') {
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
              } else {
                  return "❌ Opción inválida. Por favor, selecciona un número de la lista.";
              }
          } else {
             const found = campoActual.opciones.find(o => o.toLowerCase() === respuesta.toLowerCase());
             if (found) respuesta = found;
             else return "❌ Por favor, selecciona el número de una de las opciones válidas.";
          }
      } else if (campoActual.validacion) {
          if (!this.validarRespuesta(respuesta, campoActual.validacion)) {
              return `❌ Respuesta inválida. Por favor, proporciona un ${campoActual.validacion} válido.`;
          }
      }

      sesion.respuestas[campoActual.id] = respuesta;
      sesion.step++;
      this.sesiones.set(from, sesion);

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
