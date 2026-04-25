import fs from 'fs';
import controlHumano from './controlHumano.js';
import log from '../utils/logger.js';

const DATA_FILE = 'data/leads.json';

class FormulariosLeads {
  constructor() {
    this.formularios = [
      {
        id: 'general',
        nombre: '📝 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'telefono', pregunta: '¿A qué *número de teléfono* podemos contactarte?', tipo: 'texto', requerido: true },
          { id: 'email', pregunta: '¿Cuál es tu *correo electrónico*?', tipo: 'texto', requerido: false },
          { id: 'consulta', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu *número de teléfono*?', tipo: 'texto', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa', 'Otro'], requerido: true },
          { id: 'necesidad', pregunta: '¿Qué trámite necesitas realizar?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚗 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'telefono', pregunta: '¿A qué *número de teléfono* podemos llamarte ahora mismo?', tipo: 'texto', requerido: true },
          { id: 'fecha', pregunta: '¿Cuándo ocurrió el accidente? (Aprox)', tipo: 'texto', requerido: true },
          { id: 'lesiones', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true }
        ]
      }
    ];
    this.formulariosMap = new Map(this.formularios.map(f => [f.id, f]));
    this.leads = [];
    this.sesiones = new Map();
    this.colaEscritura = Promise.resolve();
    this.cargarLeads();
  }

  cargarLeads() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        this.leads = JSON.parse(data);
      } else {
        this.guardarLeads();
      }
    } catch (error) {
      log.error('Error cargando leads', error);
    }
  }

  async guardarLeads() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
      } catch (error) {
        log.error('Error guardando leads', error);
      }
    });
    return this.colaEscritura;
  }

  obtenerFormularios() {
    return this.formularios;
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from);
  }

  async iniciarFormulario(from, formId, contacto) {
    const formulario = this.formulariosMap.get(formId);
    if (!formulario) return 'Formulario no encontrado.';

    const nombre = contacto.pushname || contacto.name || 'Usuario';
    const numero = from.replace('@c.us', '');

    this.sesiones.set(from, {
      formId,
      pasoActual: 0,
      datos: {},
      contacto: {
        numero,
        nombre,
        whatsappId: from
      }
    });

    log.info(`Iniciando formulario ${formId} para ${log.redact(from)}`);
    return `¡Excelente! Vamos a recopilar algunos datos para ayudarte mejor.\n\n${formulario.campos[0].pregunta}`;
  }

  async procesarRespuesta(from, respuesta) {
    const sesion = this.sesiones.get(from);
    if (!sesion) return null;

    const formulario = this.formulariosMap.get(sesion.formId);
    const campoActual = formulario.campos[sesion.pasoActual];

    // Validate options
    if (campoActual.tipo === 'opcion') {
      if (/^\d+$/.test(respuesta.trim())) {
         const idx = parseInt(respuesta.trim()) - 1;
         if (idx >= 0 && idx < campoActual.opciones.length) {
             sesion.datos[campoActual.id] = campoActual.opciones[idx];
         } else {
             return `Opción no válida. Por favor, selecciona un número del 1 al ${campoActual.opciones.length}.\n\n${campoActual.pregunta}`;
         }
      } else {
         return `Por favor, responde con el número de la opción deseada.\n\n${campoActual.pregunta}`;
      }
    } else {
        sesion.datos[campoActual.id] = respuesta.trim();
    }

    // Avanzar paso
    sesion.pasoActual++;

    // Check if finished
    if (sesion.pasoActual >= formulario.campos.length) {
      return await this.finalizarFormulario(from, sesion);
    }

    // Next question
    const proximoCampo = formulario.campos[sesion.pasoActual];
    return proximoCampo.pregunta;
  }

  async finalizarFormulario(from, sesion) {
    const lead = {
      id: `lead_${Date.now()}`,
      formulario: sesion.formId,
      datos: sesion.datos,
      contacto: sesion.contacto,
      fechaCaptura: new Date().toISOString(),
      estado: 'nuevo'
    };

    this.leads.push(lead);
    await this.guardarLeads();
    this.sesiones.delete(from);

    log.success(`Nuevo lead capturado: ${log.redact(lead.contacto.nombre)} (${lead.formulario})`);

    // Notificar al admin y pausar
    await controlHumano.notificarNuevoLead(lead);

    return `¡Gracias! Hemos recibido tus datos correctamente.\nUn asesor se pondrá en contacto contigo muy pronto.`;
  }
}

export default new FormulariosLeads();
