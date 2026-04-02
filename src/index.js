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

  await estadisticas.registrarMensajeRecibido();

  // 1. Reenvío de canales
  if (esCanal || (esGrupo && reenvioManager.config.canalOrigenId === mensaje.from)) {
    await reenvioManager.procesarMensaje(mensaje);
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
    const contacto = await mensaje.getContact();

    // 1) Non-string type guard
    if (typeof mensaje.body !== 'string') {
      return;
    }

    // 2) controlHumano.estaEnPausa
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // 3) ${mensaje.from}_selecting_form state
    if (formulariosLeads.sesiones.get(`${mensaje.from}_selecting_form`)) {
      if (/^\d+$/.test(mensaje.body.trim())) {
        const idx = parseInt(mensaje.body.trim()) - 1;
        const forms = formulariosLeads.obtenerFormularios();
        if (idx >= 0 && idx < forms.length) {
             const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
             await whatsappClient.enviarMensaje(mensaje.from, init);
             await estadisticas.registrarMensajeEnviado();
             formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);
             return;
        }
      }
    }

    // 4) formulariosLeads.tieneSesionActiva
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      await estadisticas.registrarMensajeEnviado();
      return;
    }

    // 5) alertasAdmin.procesarMensaje
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta?.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje, contacto);
      return;
    }

    // 6) Auto-detect 'formulario' intention
    if (mensaje.body.toLowerCase().includes('formulario')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         await whatsappClient.enviarMensaje(mensaje.from, txt);
         await estadisticas.registrarMensajeEnviado();
         formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, true);
         return;
    }

    // 7) respuestasAutomaticas.debeResponder
    if (respuestasAutomaticas.debeResponder(mensaje.body, mensaje.from)) {
      const respuesta = respuestasAutomaticas.procesarMensaje(mensaje.body, mensaje.from);
      if (respuesta) {
          await whatsappClient.enviarMensaje(mensaje.from, respuesta);
          await estadisticas.registrarMensajeEnviado();
          return;
      }
    }
  }
}

main();
