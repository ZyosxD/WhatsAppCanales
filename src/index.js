import log from './utils/logger.js';
import { validarConfiguracion } from './utils/env.js';
import whatsappClient from './modules/whatsappClient.js';
import reenvioManager from './modules/reenvio.js';
import controlHumano from './modules/controlHumano.js';
import formulariosLeads from './modules/formulariosLeads.js';
import alertasAdmin from './modules/alertasAdmin.js';
import respuestasAutomaticas from './modules/respuestasAutomaticas.js';
import estadisticas from './modules/estadisticas.js';
import { mostrarMenuPrincipal } from './modules/menu.js';
// Required to start crons automatically:
import './modules/mensajesProgramados.js';
import './modules/reportes.js';

async function iniciarSistema() {
    log.banner();

    const configValid = validarConfiguracion();
    if (!configValid.valido) {
        configValid.errores.forEach(e => log.error(e));
        process.exit(1);
    }

    await whatsappClient.inicializar();

    whatsappClient.client.on('message', procesarMensajeEntrante);

    // Setup signal handlers
    process.on('SIGINT', async () => {
        log.info('Cerrando aplicación...');
        await whatsappClient.cerrar();
        process.exit(0);
    });
    process.on('SIGTERM', async () => {
        log.info('Cerrando aplicación...');
        await whatsappClient.cerrar();
        process.exit(0);
    });

    setTimeout(mostrarMenuPrincipal, 3000);
}

async function procesarMensajeEntrante(mensaje) {
    await estadisticas.registrarRecibido();

    const esGrupo = mensaje.from.includes('@g.us');
    const esCanal = mensaje.from.includes('@newsletter');

    // 1. Reenvío de canales y grupos que sean origen
    if (esCanal || esGrupo) {
        if (mensaje.from === reenvioManager.config.canalOrigenId) {
            await reenvioManager.procesarMensaje(mensaje);
        }
        return; // Group messages logic for general bots could be here, but we return to not trigger DMs logic
    }

    // 2. Chats privados (Strict sequential logic)
    if (!esGrupo && !esCanal) {
        // 1) Non-string type guard
        if (typeof mensaje.body !== 'string') {
            return;
        }

        const texto = mensaje.body.trim();

        // 2) controlHumano.estaEnPausa
        if (controlHumano.estaEnPausa(mensaje.from)) {
            return; // No responder
        }

        // 3) selecting_form state
        if (formulariosLeads.sesiones.has(`${mensaje.from}_selecting_form`)) {
            const num = Number(texto);
            const formObj = formulariosLeads.sesiones.get(`${mensaje.from}_selecting_form`);
            formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);

            if (!isNaN(num) && num > 0 && num <= formulariosLeads.formularios.length) {
                const pregunta = formulariosLeads.iniciarFormulario(mensaje.from, num - 1, { nombre: formObj.nombre, numero: mensaje.from.replace('@c.us', ''), whatsappId: mensaje.from });
                if (pregunta) {
                    await whatsappClient.enviarMensaje(mensaje.from, pregunta);
                }
            } else {
                await whatsappClient.enviarMensaje(mensaje.from, "❌ Opción no válida. Intenta de nuevo.");
            }
            return;
        }

        // 4) formulariosLeads.tieneSesionActiva
        if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
            const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, texto);
            if (respuesta) {
                await whatsappClient.enviarMensaje(mensaje.from, respuesta);
            }
            return;
        }

        // 5) alertasAdmin.procesarMensaje
        const contactoInfo = { nombre: 'Cliente', numero: mensaje.from.replace('@c.us', '') };
        const alerta = await alertasAdmin.procesarMensaje(mensaje, contactoInfo);
        if (alerta?.tipo === 'urgente') {
            return; // Ya fue notificado y pausado
        }

        // 6) Auto-detect 'formulario' intention
        const isFormIntent = /quiero informaci|formulario|llenar datos/i.test(texto);
        if (isFormIntent) {
            const menu = formulariosLeads.getMenuFormularios();
            formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, { nombre: contactoInfo.nombre });
            await whatsappClient.enviarMensaje(mensaje.from, menu);
            return;
        }

        // 7) respuestasAutomaticas.debeResponder
        if (respuestasAutomaticas.debeResponder(texto)) {
            const respuesta = respuestasAutomaticas.procesarMensaje(texto);
            if (respuesta) {
                await whatsappClient.enviarMensaje(mensaje.from, respuesta);
            }
        }
    }
}

iniciarSistema();
