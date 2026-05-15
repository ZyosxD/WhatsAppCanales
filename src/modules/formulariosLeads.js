import fs from 'fs';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';
const SESSION_TTL = 60 * 60 * 1000; // 1 hour
const CLEANUP_INTERVAL = 10 * 60 * 1000; // 10 minutes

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
        },
        {
            id: 'accidente',
            nombre: '🚗 Formulario de Accidente',
            campos: [
                { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
                { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente?', tipo: 'texto', requerido: true }
            ]
        }
    ];
    // Map for O(1) lookup
    this.formulariosMap = new Map();
    this.formularios.forEach(f => this.formulariosMap.set(f.id, f));

    this.sesiones = new Map();
    this.leads = [];
    this.cargarDatos();

    // Background cleanup for expired sessions
    this.cleanupTimer = setInterval(() => {
        this.limpiarSesionesExpiradas();
    }, CLEANUP_INTERVAL);
    this.cleanupTimer.unref(); // Prevent blocking exit
  }

  cargarDatos() {
      try {
          if (fs.existsSync(DATA_FILE)) {
              this.leads = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
          } else {
              if (!fs.existsSync('data')) {
                  fs.mkdirSync('data', { recursive: true });
              }
          }
      } catch (e) { log.error('Error cargando leads', e); }
  }

  guardarDatos() {
      try {
          fs.writeFileSync(DATA_FILE, JSON.stringify(this.leads, null, 2));
      } catch (e) { log.error('Error guardando leads', e); }
  }

  tieneSesionActiva(from) {
      return this.sesiones.has(from) && this.sesiones.get(from) !== 'selecting_form';
  }

  limpiarSesionesExpiradas() {
      const now = Date.now();
      for (const [from, sesion] of this.sesiones.entries()) {
          // If the session object has ultimaActividad and it's older than TTL
          if (sesion && typeof sesion === 'object' && sesion.ultimaActividad) {
              if (now - sesion.ultimaActividad > SESSION_TTL) {
                  this.sesiones.delete(from);
                  log.debug(`Sesión de formulario expirada para: ${from}`);
              }
          }
      }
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
              nombre: contacto?.pushname || 'Desconocido',
              numero: from.replace('@c.us', '')
          },
          ultimaActividad: Date.now()
      });

      return `Has seleccionado: *${form.nombre}*\n\n${form.campos[0].pregunta}`;
  }

  async procesarRespuesta(from, mensajeBody) {
      const sesion = this.sesiones.get(from);
      if (!sesion || typeof sesion !== 'object') return null;

      // Update activity timestamp for TTL
      sesion.ultimaActividad = Date.now();

      const form = this.formulariosMap.get(sesion.formId);
      if (!form) return null;

      const campoActual = form.campos[sesion.step];

      // Type checking for media, fallback to empty string
      let respuesta = typeof mensajeBody === 'string' ? mensajeBody.trim() : '';

      if (campoActual.tipo === 'opcion') {
          if (/^\d+$/.test(respuesta)) {
              const idx = parseInt(respuesta) - 1;
              if (idx >= 0 && idx < campoActual.opciones.length) {
                  respuesta = campoActual.opciones[idx];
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
          this.guardarDatos();
          this.sesiones.delete(from);

          await controlHumano.notificarNuevoLead(lead);

          return "✅ ¡Gracias! Hemos recibido tus datos. Un asesor te contactará pronto.";
      }
  }

  obtenerFormularios() {
      return this.formularios; // Returns array to maintain indexing compatibility
  }
}

export default new FormulariosLeads();