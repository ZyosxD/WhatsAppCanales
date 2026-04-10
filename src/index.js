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
  // Only process if the group or channel explicitly matches the origin id
  if ((esCanal || esGrupo) && reenvioManager.config.canalOrigenId === mensaje.from) {
    await reenvioManager.procesarMensaje(mensaje);
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
    // strict sequential order required by memory:
    // 1) Non-string type guard
    // 2) controlHumano.estaEnPausa
    // 3) ${mensaje.from}_selecting_form state
    // 4) formulariosLeads.tieneSesionActiva
    // 5) alertasAdmin.procesarMensaje
    // 6) Auto-detect 'formulario' intention
    // 7) respuestasAutomaticas.debeResponder

    // 1) Non-string type guard
    if (typeof mensaje.body !== 'string') {
        return;
    }

    const contacto = await mensaje.getContact();

    // 2) Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // 3) Check form selection by number logic (selecting state)
    // The instructions say checking a temporary state key `${mensaje.from}_selecting_form` in `formulariosLeads.sesiones` outside and before the `tieneSesionActiva(mensaje.from)` block
    if (formulariosLeads.sesiones.get(`${mensaje.from}_selecting_form`)) {
        if (/^\d+$/.test(mensaje.body.trim())) {
            const idx = parseInt(mensaje.body.trim()) - 1;
            const forms = formulariosLeads.obtenerFormularios();
            if (idx >= 0 && idx < forms.length) {
                 formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);
                 const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                 await whatsappClient.enviarMensaje(mensaje.from, init);
                 estadisticas.registrarMensajeEnviado();
                 return;
            } else {
                 await whatsappClient.enviarMensaje(mensaje.from, "Opción inválida. Responde con el número del formulario.");
                 return;
            }
        }
    }

    // 4) Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) {
          await whatsappClient.enviarMensaje(mensaje.from, respuesta);
          estadisticas.registrarMensajeEnviado();
      }
      return;
    }

    // 5) Verificar alertas urgentes
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta?.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje);
      return;
    }

    // 6) Auto-detect form intention if not handled by auto-responses
    if (mensaje.body.toLowerCase().includes('formulario') || mensaje.body.toLowerCase().includes('quiero información')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);

         // Set selecting state
         formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, true);

         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         return;
    }

    // 7) Respuestas automáticas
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
