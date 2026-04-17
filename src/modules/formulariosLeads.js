import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { controlHumano } from './controlHumano.js';

class FormulariosLeads {
  constructor() {
    this.dataFile = path.resolve('data/leads.json');
    this.leads = [];
    this.colaEscritura = Promise.resolve();
    this.sesiones = new Map();

    // Configuración de formularios predefinidos
    this.formularios = [
      {
        id: 'general',
        nombre: '📝 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu *teléfono* de contacto?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'servicio', pregunta: '¿Qué servicio te interesa?\n1. Internet\n2. Telefonía\n3. Otro', tipo: 'opcion', opciones: ['Internet', 'Telefonía', 'Otro'], requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true },
          { id: 'telefono', pregunta: 'Por favor, proporciona tu *teléfono* para contactarte.', tipo: 'texto', validacion: 'telefono', requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚗 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿A qué *teléfono* podemos llamarte?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'lesion', pregunta: '¿Hubo lesiones?\n1. Sí\n2. No', tipo: 'opcion', opciones: ['Sí', 'No'], requerido: true }
        ]
      }
    ];

    this.formulariosMap = new Map();
    this.formularios.forEach(f => this.formulariosMap.set(f.id, f));

    this.cargarDatos();
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.dataFile)) {
        const fileContent = fs.readFileSync(this.dataFile, 'utf-8');
        this.leads = JSON.parse(fileContent);
      }
    } catch (error) {
      log.error('Error cargando leads:', error.message);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
        await fs.promises.writeFile(this.dataFile, JSON.stringify(this.leads, null, 2), 'utf-8');
      } catch (error) {
        log.error('Error al guardar leads:', error.message);
      }
    });
    return this.colaEscritura;
  }

  obtenerFormularios() {
    return this.formularios;
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from) && !this.sesiones.get(`${from}_selecting_form`);
  }

  iniciarFormulario(from, formId, contactoInfo) {
    const form = this.formulariosMap.get(formId);
    if (!form) return null;

    this.sesiones.set(from, {
      formId: form.id,
      pasoActual: 0,
      datos: {},
      contacto: contactoInfo
    });

    return form.campos[0].pregunta;
  }

  validarRespuesta(respuesta, tipo, validacion, opciones) {
    const MAX_LENGTH = 500;
    if (respuesta.length > MAX_LENGTH) {
      return { valido: false, mensaje: `La respuesta es demasiado larga (máx ${MAX_LENGTH} caracteres).` };
    }

    if (tipo === 'opcion') {
      const num = parseInt(respuesta.trim(), 10);
      if (isNaN(num) || num < 1 || num > opciones.length) {
        return { valido: false, mensaje: 'Por favor, selecciona un número válido de las opciones.' };
      }
      return { valido: true, valor: opciones[num - 1] };
    }

    if (validacion === 'nombre') {
      if (respuesta.trim().length < 3) {
        return { valido: false, mensaje: 'Por favor, ingresa un nombre válido (mínimo 3 caracteres).' };
      }
      return { valido: true, valor: respuesta.trim() };
    }

    if (validacion === 'telefono') {
      const telRegex = /^[\\d\\s\\+\\-\\(\\)]{7,20}$/;
      if (!telRegex.test(respuesta.trim())) {
        return { valido: false, mensaje: 'Por favor, ingresa un número de teléfono válido.' };
      }
      return { valido: true, valor: respuesta.trim() };
    }

    if (validacion === 'email') {
      const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
      if (!emailRegex.test(respuesta.trim())) {
        return { valido: false, mensaje: 'Por favor, ingresa un correo electrónico válido.' };
      }
      return { valido: true, valor: respuesta.trim() };
    }

    return { valido: true, valor: respuesta.trim() };
  }

  async procesarRespuesta(from, respuesta) {
    const sesion = this.sesiones.get(from);
    if (!sesion) return null;

    const form = this.formulariosMap.get(sesion.formId);
    const campo = form.campos[sesion.pasoActual];

    const validacion = this.validarRespuesta(respuesta, campo.tipo, campo.validacion, campo.opciones);
    if (!validacion.valido) {
      return `❌ ${validacion.mensaje}\n\n${campo.pregunta}`;
    }

    // Save answer
    sesion.datos[campo.id] = validacion.valor;
    sesion.pasoActual++;

    // Check if form is complete
    if (sesion.pasoActual >= form.campos.length) {
      const nuevoLead = {
        id: `lead_${Date.now()}`,
        formulario: form.id,
        datos: sesion.datos,
        contacto: sesion.contacto,
        fechaCaptura: new Date().toISOString(),
        estado: 'nuevo'
      };

      this.leads.push(nuevoLead);
      await this.guardarDatos();
      this.sesiones.delete(from);

      // Notify and pause
      await controlHumano.notificarNuevoLead(nuevoLead);

      return '✅ ¡Gracias! Hemos recibido tus datos correctamente. Un asesor se comunicará contigo pronto.';
    } else {
      // Next question
      const siguienteCampo = form.campos[sesion.pasoActual];
      return siguienteCampo.pregunta;
    }
  }

  marcarComoContactado(leadId) {
    const lead = this.leads.find(l => l.id === leadId);
    if (lead) {
      lead.estado = 'contactado';
      this.guardarDatos();
      return true;
    }
    return false;
  }
}

export const formulariosLeads = new FormulariosLeads();
