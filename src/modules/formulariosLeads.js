import fs from 'fs';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';

class FormulariosLeads {
  constructor() {
    this.leads = [];
    this.sesiones = new Map();
    this.formularios = [
      {
        id: 'general',
        nombre: '📝 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu número de teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'email', pregunta: '¿Cuál es tu correo electrónico?', tipo: 'texto', validacion: 'email', requerido: true },
          { id: 'interes', pregunta: '¿Qué servicio te interesa?', tipo: 'texto', validacion: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚗 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Tu teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'lesion', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true }
        ]
      }
    ];
    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        if (!data.trim()) {
             this.leads = [];
        } else {
             this.leads = JSON.parse(data);
        }
      }
    } catch (error) {
      log.error('Error cargando leads', error);
      this.leads = [];
    }
  }

  guardarDatos() {
    try {
      this.colaEscritura = (this.colaEscritura || Promise.resolve()).then(async () => {
         await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
      });
    } catch (error) {
      log.error('Error guardando leads', error);
    }
  }

  obtenerFormularios() {
    return this.formularios;
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from);
  }

  async iniciarFormulario(from, formId, contacto) {
    const form = this.formularios.find(f => f.id === formId);
    if (!form) return 'Formulario no encontrado.';

    this.sesiones.set(from, {
      formId,
      step: 0,
      datos: {},
      contacto: {
          numero: from.replace('@c.us', ''),
          nombre: contacto?.pushname || 'Usuario',
          whatsappId: from
      }
    });

    return `Iniciando ${form.nombre}...\n\n${form.campos[0].pregunta}`;
  }

  validarRespuesta(respuesta, campo) {
      if (!respuesta || typeof respuesta !== 'string') return false;

      const res = respuesta.trim();
      if (res.length > 500) return false; // MAX_LENGTH rule

      switch (campo.validacion) {
          case 'nombre':
              return res.length >= 3;
          case 'telefono':
              return /^\+?[\d\s-]{8,20}$/.test(res);
          case 'email':
              return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(res);
          default:
              return res.length > 0;
      }
  }

  async procesarRespuesta(from, respuesta) {
    const sesion = this.sesiones.get(from);
    if (!sesion) return null;

    if (typeof respuesta !== 'string') return 'Por favor, envía texto válido.';

    const form = this.formularios.find(f => f.id === sesion.formId);
    const campoActual = form.campos[sesion.step];

    // Opciones handling
    if (campoActual.tipo === 'opcion') {
        const idx = parseInt(respuesta.trim()) - 1;
        if (isNaN(idx) || idx < 0 || idx >= campoActual.opciones.length) {
            return 'Opción inválida. Por favor, selecciona el número de la opción.\n\n' + campoActual.pregunta;
        }
        sesion.datos[campoActual.id] = campoActual.opciones[idx];
    } else {
        if (!this.validarRespuesta(respuesta, campoActual)) {
            return `Valor inválido para ${campoActual.id}. Por favor, intenta de nuevo.\n\n${campoActual.pregunta}`;
        }
        sesion.datos[campoActual.id] = respuesta.trim();
    }

    sesion.step++;

    if (sesion.step < form.campos.length) {
        this.sesiones.set(from, sesion); // Save map state
        return form.campos[sesion.step].pregunta;
    } else {
        // Completed
        const newLead = {
            id: `lead_${Date.now()}`,
            formulario: form.id,
            datos: sesion.datos,
            contacto: sesion.contacto,
            fechaCaptura: new Date().toISOString(),
            estado: 'nuevo'
        };

        this.leads.push(newLead);
        this.guardarDatos();
        this.sesiones.delete(from);

        await controlHumano.notificarNuevoLead(newLead);

        return '✅ ¡Gracias! Hemos recibido tus datos correctamente. Un asesor se pondrá en contacto contigo pronto.';
    }
  }
}

export default new FormulariosLeads();
