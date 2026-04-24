import fs from 'fs';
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
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
        ],
      },
      {
        id: 'accidente',
        nombre: '🚗 Reporte de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente?', tipo: 'texto', requerido: true }
        ]
      }
    ];

    // O(1) lookup
    this.formulariosMap = new Map();
    this.formularios.forEach(f => this.formulariosMap.set(f.id, f));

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

  guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(() => {
      return fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2))
        .catch(err => log.error('Error guardando leads', err));
    });
    return this.colaEscritura;
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from);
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
        nombre: contacto?.pushname || contacto?.name || 'Desconocido',
        numero: from.replace('@c.us', '')
      }
    });

    return `Has seleccionado: *${form.nombre}*\n\n${form.campos[0].pregunta}`;
  }

  async procesarRespuesta(from, mensajeBody) {
    const sesion = this.sesiones.get(from);
    if (!sesion) return null;
    if (typeof mensajeBody !== 'string') return null;

    const form = this.formulariosMap.get(sesion.formId);
    const campoActual = form.campos[sesion.step];

    let respuesta = mensajeBody.trim();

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
    return this.formularios; // Keep returning array for index-based logic
  }
}

export default new FormulariosLeads();
