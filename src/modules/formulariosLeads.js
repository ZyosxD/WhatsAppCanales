import fs from 'fs';
import path from 'path';
import { log } from '../utils/logger.js';
import { controlHumano } from './controlHumano.js';

const DATA_FILE = path.join(process.cwd(), 'data', 'leads.json');

class FormulariosLeads {
  constructor() {
    this.formularios = [
      {
        id: 'general',
        nombre: '📋 Formulario General',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre*?', tipo: 'texto', requerido: true },
          { id: 'telefono', pregunta: '¿Cuál es tu *teléfono* de contacto?', tipo: 'texto', requerido: true }
        ]
      },
      {
        id: 'migracion',
        nombre: '🛂 Formulario de Migración',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', requerido: true },
          { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true }
        ]
      },
      {
        id: 'accidente',
        nombre: '🚗 Formulario de Accidente',
        campos: [
          { id: 'nombre', pregunta: '¿Cuál es tu *nombre*?', tipo: 'texto', requerido: true },
          { id: 'fecha', pregunta: '¿Cuándo fue el accidente? (ej. Ayer, 12 de Enero)', tipo: 'texto', requerido: true }
        ]
      }
    ];

    this.formulariosMap = new Map();
    this.formularios.forEach(f => this.formulariosMap.set(f.id, f));

    this.leads = [];
    this.sesiones = new Map();
    this.colaEscritura = Promise.resolve();
    this.cargarLeads();
  }

  cargarLeads() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        this.leads = JSON.parse(raw);
      } else {
        this._guardarDatosSync();
      }
    } catch (error) {
      log.error('Error cargando leads.json', error);
    }
  }

  _guardarDatosSync() {
    try {
      if (!fs.existsSync(path.dirname(DATA_FILE))) {
        fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.leads, null, 2));
    } catch (error) {
      log.error('Error guardando leads.json (sync)', error);
    }
  }

  async guardarDatos() {
    this.colaEscritura = this.colaEscritura.then(async () => {
      try {
        if (!fs.existsSync(path.dirname(DATA_FILE))) {
          await fs.promises.mkdir(path.dirname(DATA_FILE), { recursive: true });
        }
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(this.leads, null, 2));
      } catch (error) {
        log.error('Error guardando leads.json', error);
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

  iniciarFormulario(from, formularioId, contacto) {
    const form = this.formulariosMap.get(formularioId);
    if (!form) return null;

    this.sesiones.set(from, {
      formularioId,
      pasoActual: 0,
      datos: {},
      contacto: {
        numero: contacto?.number || from.split('@')[0],
        nombre: contacto?.name || contacto?.pushname || 'Desconocido',
        whatsappId: from
      }
    });

    return form.campos[0].pregunta;
  }

  async procesarRespuesta(from, mensajeBody) {
      if (typeof mensajeBody !== 'string') return "Por favor, responde con texto.";

      const sesion = this.sesiones.get(from);
      if (!sesion) return null;

      const form = this.formulariosMap.get(sesion.formularioId);
      const campoActual = form.campos[sesion.pasoActual];

      let valorGuardar = mensajeBody.trim();

      // Validación simple para opciones
      if (campoActual.tipo === 'opcion') {
          const num = parseInt(valorGuardar, 10);
          if (!isNaN(num) && num >= 1 && num <= campoActual.opciones.length) {
              valorGuardar = campoActual.opciones[num - 1];
          }
      }

      sesion.datos[campoActual.id] = valorGuardar;
      sesion.pasoActual++;

      if (sesion.pasoActual < form.campos.length) {
          // Siguiente pregunta
          return form.campos[sesion.pasoActual].pregunta;
      } else {
          // Formulario completado
          const lead = {
              id: `lead_${Date.now()}`,
              formulario: form.id,
              datos: sesion.datos,
              contacto: sesion.contacto,
              fechaCaptura: new Date().toISOString(),
              estado: 'nuevo'
          };

          this.leads.push(lead);
          await this.guardarDatos();
          this.sesiones.delete(from);

          // Notificar admin y pausar bot
          await controlHumano.notificarNuevoLead(lead);

          return "¡Gracias! Hemos recibido tus datos y un asesor se pondrá en contacto contigo pronto.";
      }
  }
}

export const formulariosLeads = new FormulariosLeads();
