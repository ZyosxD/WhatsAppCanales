import fs from 'fs/promises';
import { log } from '../utils/logger.js';
import { controlHumano } from './controlHumano.js';

class FormulariosLeads {
  constructor() {
    this.dataFile = 'data/leads.json';
    this.leads = [];
    this.sesiones = new Map(); // Store active form sessions
    this.MAX_LENGTH = 500;
    this.colaEscritura = Promise.resolve();

    // Formularios predefinidos en memoria o JSON (simplificado aquí)
    this.formularios = [
      {
        id: 'general',
        nombre: '📋 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
          { id: 'telefono', pregunta: '¿Tu número de teléfono?', tipo: 'texto', validacion: 'telefono' }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'] }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚑 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre' },
          { id: 'telefono', pregunta: '¿Tu teléfono?', tipo: 'texto', validacion: 'telefono' }
        ]
      }
    ];
  }

  async inicializar() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf8');
      this.leads = JSON.parse(data);
    } catch (error) {
      if (error.code !== 'ENOENT') {
         log.error('Error inicializando leads', error);
      }
    }
  }

  async guardar() {
    this.colaEscritura = this.colaEscritura.then(() =>
      fs.writeFile(this.dataFile, JSON.stringify(this.leads, null, 2), 'utf8')
    ).catch(err => log.error('Error guardando leads', err));
    return this.colaEscritura;
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from) && !this.sesiones.has(`${from}_selecting_form`);
  }

  getMenuFormularios() {
    let msg = 'Por favor, selecciona qué tipo de información necesitas (envía el número):\n\n';
    this.formularios.forEach((f, index) => {
       msg += `${index + 1}. ${f.nombre}\n`;
    });
    return msg;
  }

  iniciarFormulario(from, formId) {
    const form = this.formularios.find(f => f.id === formId);
    if (!form) return null;

    this.sesiones.set(from, {
       formId: form.id,
       pasoActual: 0,
       datos: {}
    });
    return form.campos[0].pregunta;
  }

  validarRespuesta(texto, campo) {
    if (!texto || texto.length > this.MAX_LENGTH) return false;

    if (campo.tipo === 'opcion') {
       const num = parseInt(texto.trim(), 10);
       if (!isNaN(num) && num > 0 && num <= campo.opciones.length) {
          return campo.opciones[num - 1];
       }
       return false; // must match an option
    }

    if (campo.validacion === 'nombre') {
       return texto.trim().length >= 3 ? texto.trim() : false;
    }
    if (campo.validacion === 'telefono') {
       // Allow digits, +, spaces, hyphens
       const regex = /^[+\d\s-]{7,20}$/;
       return regex.test(texto.trim()) ? texto.trim() : false;
    }
    if (campo.validacion === 'email') {
       const regex = /^\S+@\S+\.\S+$/;
       return regex.test(texto.trim()) ? texto.trim() : false;
    }

    return texto.trim();
  }

  async procesarRespuesta(from, texto) {
    if (!this.sesiones.has(from)) return null;
    const session = this.sesiones.get(from);
    const form = this.formularios.find(f => f.id === session.formId);
    if (!form) return null;

    const campo = form.campos[session.pasoActual];
    const valorValido = this.validarRespuesta(texto, campo);

    if (valorValido === false) {
       return `⚠️ Respuesta inválida. Por favor intenta de nuevo.\n\n${campo.pregunta}`;
    }

    session.datos[campo.id] = valorValido;
    session.pasoActual++;

    // Check if finished
    if (session.pasoActual >= form.campos.length) {
       await this.guardarLead(from, session);
       this.sesiones.delete(from);
       return `✅ ¡Gracias! Hemos guardado tus datos. Un agente se contactará contigo pronto.`;
    } else {
       return form.campos[session.pasoActual].pregunta;
    }
  }

  async guardarLead(from, session) {
    const lead = {
       id: `lead_${Date.now()}`,
       formulario: session.formId,
       datos: session.datos,
       contacto: {
         whatsappId: from,
         numero: from.split('@')[0],
         nombre: session.datos.nombre || 'Desconocido'
       },
       fechaCaptura: new Date().toISOString(),
       estado: 'nuevo'
    };

    this.leads.push(lead);
    await this.guardar();

    // Notify admin
    await controlHumano.notificarNuevoLead(lead);
  }
}

export const formulariosLeads = new FormulariosLeads();
