import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';
import controlHumano from './controlHumano.js';

class FormulariosLeads {
    constructor() {
        this.dataFile = path.resolve('data/leads.json');
        this.colaEscritura = Promise.resolve();
        this.sesiones = new Map();
        this.formularios = [
            {
                id: 'migracion',
                nombre: '🛂 Formulario de Migración',
                campos: [
                    { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                    { id: 'telefono', pregunta: '¿Cuál es tu teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true },
                    { id: 'situacion', pregunta: '¿Tu situación migratoria?\n1. Indocumentado\n2. Visa\n3. Otro', tipo: 'opcion', opciones: ['Indocumentado', 'Visa de turista', 'Otro'], requerido: true }
                ]
            },
            {
                id: 'accidente',
                nombre: '🚗 Formulario de Accidente',
                campos: [
                    { id: 'nombre', pregunta: '¿Cuál es tu *nombre completo*?', tipo: 'texto', validacion: 'nombre', requerido: true },
                    { id: 'telefono', pregunta: '¿Cuál es tu teléfono?', tipo: 'texto', validacion: 'telefono', requerido: true }
                ]
            }
        ];
        this.leads = [];
        this.cargarLeads();
    }

    async cargarLeads() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const dataStr = await fs.promises.readFile(this.dataFile, 'utf-8');
                this.leads = JSON.parse(dataStr);
            }
        } catch (error) {
            log.error('Error al cargar leads', error);
        }
    }

    async guardarLeads() {
        this.colaEscritura = this.colaEscritura.then(async () => {
            try {
                if (!fs.existsSync(path.dirname(this.dataFile))) {
                    await fs.promises.mkdir(path.dirname(this.dataFile), { recursive: true });
                }
                await fs.promises.writeFile(this.dataFile, JSON.stringify(this.leads, null, 2), 'utf-8');
            } catch (error) {
                log.error('Error al guardar leads', error);
            }
        });
        return this.colaEscritura;
    }

    tieneSesionActiva(from) {
        return this.sesiones.has(from);
    }

    getMenuFormularios() {
        let msg = `Por favor selecciona el formulario que deseas completar:\n\n`;
        this.formularios.forEach((f, idx) => {
            msg += `${idx + 1}. ${f.nombre}\n`;
        });
        return msg;
    }

    iniciarFormulario(from, formIndex, contactoInfo) {
        const form = this.formularios[formIndex];
        if (!form) return null;

        this.sesiones.set(from, {
            formularioId: form.id,
            pasoActual: 0,
            datos: {},
            contacto: contactoInfo
        });
        return form.campos[0].pregunta;
    }

    validarCampo(texto, tipo, validacion) {
        if (typeof texto !== 'string') return false;
        if (texto.length > 500) return false;

        if (validacion === 'nombre') {
            return texto.trim().length >= 3;
        } else if (validacion === 'telefono') {
            return /^\+?[\d\s-]{7,15}$/.test(texto.trim());
        } else if (validacion === 'email') {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim());
        } else if (tipo === 'opcion') {
            const num = Number(texto.trim());
            return !isNaN(num) && num > 0;
        }
        return true;
    }

    async procesarRespuesta(from, texto) {
        if (typeof texto !== 'string') return null;

        const sesion = this.sesiones.get(from);
        if (!sesion) return null;

        const form = this.formularios.find(f => f.id === sesion.formularioId);
        const campo = form.campos[sesion.pasoActual];

        if (!this.validarCampo(texto, campo.tipo, campo.validacion)) {
            return `❌ Respuesta inválida. ${campo.pregunta}`;
        }

        if (campo.tipo === 'opcion') {
            const num = Number(texto.trim());
            if (num > form.campos[sesion.pasoActual].opciones.length) {
                return `❌ Opción inválida. ${campo.pregunta}`;
            }
            sesion.datos[campo.id] = form.campos[sesion.pasoActual].opciones[num - 1];
        } else {
            sesion.datos[campo.id] = texto.trim();
        }

        sesion.pasoActual++;

        if (sesion.pasoActual < form.campos.length) {
            this.sesiones.set(from, sesion);
            return form.campos[sesion.pasoActual].pregunta;
        } else {
            // Completado
            const lead = {
                id: `lead_${Date.now()}`,
                formulario: form.id,
                datos: sesion.datos,
                contacto: sesion.contacto,
                fechaCaptura: new Date().toISOString(),
                estado: 'nuevo'
            };
            this.leads.push(lead);
            await this.guardarLeads();
            this.sesiones.delete(from);

            await controlHumano.notificarNuevoLead(lead);
            return `✅ ¡Gracias! Hemos recibido tus datos y te contactaremos pronto.`;
        }
    }
}

const formulariosLeads = new FormulariosLeads();
export default formulariosLeads;
