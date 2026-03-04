import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { controlHumano } from './controlHumano.js';
import { whatsappClient } from './whatsappClient.js';

class FormulariosLeads {
  constructor() {
    this.filePath = path.join(process.cwd(), 'data', 'leads.json');
    this.formulariosPath = path.join(process.cwd(), 'data', 'formularios.json');
    this.sesiones = new Map();
    this.datos = this.cargarDatos();
    this.formularios = this.cargarFormularios();
    this.MAX_LENGTH = 500;
  }

  cargarDatos() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando leads', error);
    }
    return [];
  }

  cargarFormularios() {
    try {
      if (fs.existsSync(this.formulariosPath)) {
        return JSON.parse(fs.readFileSync(this.formulariosPath, 'utf8'));
      }
    } catch (error) {
      log.error('Error cargando formularios', error);
    }
    return [
      {
        id: 'general',
        nombre: '📝 Formulario General',
        activadores: ['informacion', 'info', 'contacto', 'asesoria'],
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Tu *teléfono* de contacto?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'motivo', pregunta: '¿En qué podemos ayudarte?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        activadores: ['migracion', 'visa', 'papeles', 'asilo'],
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Tu *teléfono* de contacto?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa', 'Otro'], requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚑 Formulario de Accidente',
        activadores: ['accidente', 'choque', 'lesion', 'hospital'],
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
          { id: 'telefono', pregunta: '¿Tu *teléfono* de contacto?', tipo: 'texto', validacion: 'telefono', requerido: true },
          { id: 'tipo', pregunta: '¿Qué tipo de accidente fue?\n1. Auto\n2. Trabajo\n3. Otro', tipo: 'opcion', opciones: ['Auto', 'Trabajo', 'Otro'], requerido: true }
        ]
      }
    ];
  }

  guardarDatos() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.datos, null, 2));
    } catch (error) {
      log.error('Error guardando leads', error);
    }
  }

  tieneSesionActiva(from) {
    return this.sesiones.has(from);
  }

  iniciarFormulario(from, formularioId, contacto) {
    const formulario = this.formularios.find(f => f.id === formularioId);
    if (!formulario) return null;

    this.sesiones.set(from, {
      formularioId,
      pasoActual: 0,
      respuestas: {},
      contacto: {
        numero: from.replace('@c.us', ''),
        nombre: contacto?.name || contacto?.pushname || '',
        whatsappId: from
      },
      intentos: 0
    });

    return formulario.campos[0].pregunta;
  }

  async procesarRespuesta(mensaje, from) {
    if (typeof mensaje.body !== 'string') return "Por favor, envía texto.";

    const sesion = this.sesiones.get(from);
    if (!sesion) return null;

    const formulario = this.formularios.find(f => f.id === sesion.formularioId);
    const campo = formulario.campos[sesion.pasoActual];

    let respuesta = mensaje.body.trim().substring(0, this.MAX_LENGTH);
    let errorValidacion = null;

    if (campo.validacion === 'nombre' && respuesta.length < 3) {
      errorValidacion = "Por favor ingresa un nombre válido (mínimo 3 letras).";
    } else if (campo.validacion === 'telefono' && !/^[0-9+-\s]{7,15}$/.test(respuesta)) {
      errorValidacion = "Por favor ingresa un teléfono válido.";
    } else if (campo.validacion === 'email' && !/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/.test(respuesta)) {
      errorValidacion = "Por favor ingresa un correo válido.";
    } else if (campo.tipo === 'opcion') {
      const opcionIndex = parseInt(respuesta) - 1;
      if (isNaN(opcionIndex) || opcionIndex < 0 || opcionIndex >= campo.opciones.length) {
        errorValidacion = "Por favor selecciona una opción válida (número).";
      } else {
        respuesta = campo.opciones[opcionIndex];
      }
    }

    if (errorValidacion) {
      sesion.intentos++;
      if (sesion.intentos >= 3) {
        this.sesiones.delete(from);
        return "Demasiados intentos inválidos. Formulario cancelado.";
      }
      return errorValidacion + "\n\n" + campo.pregunta;
    }

    sesion.respuestas[campo.id] = respuesta;
    sesion.pasoActual++;
    sesion.intentos = 0;

    if (sesion.pasoActual < formulario.campos.length) {
      return formulario.campos[sesion.pasoActual].pregunta;
    } else {
      const nuevoLead = {
        id: `lead_${Date.now()}`,
        formulario: formulario.id,
        datos: sesion.respuestas,
        contacto: sesion.contacto,
        fechaCaptura: new Date().toISOString(),
        estado: 'nuevo'
      };

      this.datos.push(nuevoLead);
      this.guardarDatos();
      this.sesiones.delete(from);

      log.success(`Nuevo lead capturado: ${nuevoLead.contacto.numero}`);
      await controlHumano.notificarNuevoLead(nuevoLead);

      return "¡Gracias! Hemos recibido tus datos. Nos pondremos en contacto contigo pronto.";
    }
  }

  obtenerLeads() {
    return this.datos;
  }
}

export const formulariosLeads = new FormulariosLeads();
