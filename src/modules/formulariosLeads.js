import fs from 'fs';
import whatsappClient from './whatsappClient.js';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';

class FormulariosLeads {
  constructor() {
    this.formularios = [
        {
            id: 'general',
            nombre: '📝 Información General',
            campos: [
                 { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                 { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
            ]
        },
        {
          id: 'migracion',
          nombre: '🛂 Formulario de Migración',
          campos: [
            { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
            { id: 'telefono', pregunta: '¿Cuál es tu número de *teléfono*?', tipo: 'texto', validacion: 'telefono', requerido: true },
            { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
            { id: 'necesidad', pregunta: 'Describe brevemente tu necesidad:', tipo: 'texto', requerido: true }
          ],
        },
        {
            id: 'accidente',
            nombre: '🚑 Reporte de Accidente',
            campos: [
                { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                { id: 'telefono', pregunta: '¿Tu número de contacto?', tipo: 'texto', validacion: 'telefono', requerido: true },
                { id: 'tipo', pregunta: '¿Tipo de accidente?\n1. Auto\n2. Trabajo\n3. Otro', tipo: 'opcion', opciones: ['Accidente de Auto', 'Accidente de Trabajo', 'Otro'], requerido: true },
                { id: 'lesion', pregunta: '¿Tienes alguna lesión? (Sí/No)', tipo: 'texto', requerido: true }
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

  validarRespuesta(respuesta, campo) {
      const texto = respuesta.trim();

      if (campo.requerido && !texto) return false;

      if (campo.tipo === 'opcion') {
          if (/^\d+$/.test(texto)) {
              const idx = parseInt(texto) - 1;
              return idx >= 0 && idx < campo.opciones.length;
          }
          return campo.opciones.includes(texto);
      }

      if (campo.validacion === 'nombre') {
          return texto.length >= 3 && /^[a-zA-ZñÑáéíóúÁÉÍÓÚ\s]+$/.test(texto);
      }

      if (campo.validacion === 'telefono') {
          // Acepta formatos +123..., 123-456..., (123) 456...
          return /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(texto.replace(/\s/g, ''));
      }

      return true; // Texto libre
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

      return `Has seleccionado: *${form.nombre}*\n\n${form.campos[0].pregunta}\n_(Escribe 'cancelar' para salir)_`;
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      if (mensajeBody.toLowerCase().trim() === 'cancelar') {
          this.sesiones.delete(from);
          return "❌ Formulario cancelado.";
      }

      const form = this.formularios.find(f => f.id === sesion.formId);
      const campoActual = form.campos[sesion.step];
      let respuesta = mensajeBody.trim();

      // Validar
      if (!this.validarRespuesta(respuesta, campoActual)) {
          return `❌ Respuesta no válida.\n\n${campoActual.pregunta}`;
      }

      // Normalizar opción
      if (campoActual.tipo === 'opcion' && /^\d+$/.test(respuesta)) {
          const idx = parseInt(respuesta) - 1;
          respuesta = campoActual.opciones[idx];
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
