import { ENV, validarConfiguracion } from './utils/env.js';
import log from './utils/logger.js';
import whatsappClient from './modules/whatsappClient.js';
import reenvioManager from './modules/reenvio.js';
import respuestasAutomaticas from './modules/respuestasAutomaticas.js';
import alertasAdmin from './modules/alertasAdmin.js';
import formulariosLeads from './modules/formulariosLeads.js';
import controlHumano from './modules/controlHumano.js';
import estadisticas from './modules/estadisticas.js';
import menu from './modules/menu.js';
import './modules/reportes.js';
import './modules/mensajesProgramados.js';

// Validar entorno
const configCheck = validarConfiguracion();
if (!configCheck.valido) {
  configCheck.errores.forEach(e => log.error(e));
  process.exit(1);
}

log.banner();

async function main() {
  try {
    await whatsappClient.inicializar();

    whatsappClient.client.on('ready', () => {
        menu.mostrarMenuPrincipal();
    });

    whatsappClient.client.on('message', async (mensaje) => {
        await procesarMensajeEntrante(mensaje);
    });

    process.on('SIGINT', async () => {
        log.info('\nApagando sistema...');
        await whatsappClient.client.destroy();
        process.exit(0);
    });

  } catch (error) {
    log.error('Error fatal', error);
  }
}

async function procesarMensajeEntrante(mensaje) {
  const esGrupo = mensaje.from.includes('@g.us');
  const esCanal = mensaje.from.includes('@newsletter');

  estadisticas.registrarMensajeRecibido();

  // 1. Reenvío de canales
  if (esCanal || (esGrupo && reenvioManager.config.canalOrigenId === mensaje.from)) {
    await reenvioManager.procesarMensaje(mensaje);
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
    if (typeof mensaje.body !== 'string') return;

    const contacto = await mensaje.getContact();

    // Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
        const sesion = formulariosLeads.getSesion(mensaje.from);
        if (sesion.step === -1) {
            // Selecting form
            if (/^\d+$/.test(mensaje.body.trim())) {
                const idx = parseInt(mensaje.body.trim()) - 1;
                const forms = formulariosLeads.obtenerFormularios();
                if (idx >= 0 && idx < forms.length) {
                     const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                     await whatsappClient.enviarMensaje(mensaje.from, init);
                     estadisticas.registrarMensajeEnviado();
                     return;
                } else {
                     await whatsappClient.enviarMensaje(mensaje.from, `⚠️ Opción inválida. Selecciona un número del 1 al ${forms.length}.`);
                     estadisticas.registrarMensajeEnviado();
                     return;
                }
            } else {
                 await whatsappClient.enviarMensaje(mensaje.from, `⚠️ Por favor, responde con el número del formulario que deseas llenar.`);
                 estadisticas.registrarMensajeEnviado();
                 return;
            }
        } else {
            // Processing form
            const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
            if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
            estadisticas.registrarMensajeEnviado();
            return;
        }
    }

    // Verificar alertas urgentes
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta?.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje, contacto, 'urgente');
      return;
    } else if (alerta?.tipo === 'oportunidad') {
      await controlHumano.notificarMensajeUrgente(mensaje, contacto, 'oportunidad');
      // No return here, allow flow to continue so bot can respond or handle forms
    }

    // Auto-detect form intention BEFORE auto-responses
    if (mensaje.body.toLowerCase().includes('formulario') || mensaje.body.toLowerCase().includes('quiero información')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);

         // Iniciar pre-sesión de formulario (step: -1)
         formulariosLeads.sesiones.set(mensaje.from, { step: -1 });

         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         return;
    }

    // Respuestas automáticas
    if (respuestasAutomaticas.debeResponder(mensaje.body, mensaje.from)) {
      const respuesta = respuestasAutomaticas.procesarMensaje(mensaje.body, mensaje.from);
      if (respuesta) {
          await whatsappClient.enviarMensaje(mensaje.from, respuesta);
          estadisticas.registrarMensajeEnviado();
          return;
      }
    }
  }
}

main();
