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
        menu.mostrarMenuPrincipal().catch(e => log.error('Error in menu', e));
    });

    whatsappClient.client.on('message', async (mensaje) => {
        try {
            await procesarMensajeEntrante(mensaje);
        } catch (err) {
            log.error('Error procesando mensaje', err);
        }
    });

    process.on('SIGINT', async () => {
        log.info('\nApagando sistema...');
        await whatsappClient.cerrar();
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
  if (esCanal || esGrupo) {
      if (esGrupo && reenvioManager.config.canalOrigenId !== mensaje.from) {
          // Optimize routing by skipping all group messages if not target
          return;
      }
      reenvioManager.procesarMensaje(mensaje);
      return;
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
    let contacto = null;
    try {
        contacto = await mensaje.getContact();
    } catch(e) {}

    // 2.1 Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // Unset form selection lock unconditionally if present
    const selectingFormStr = `${mensaje.from}_selecting_form`;
    const wasSelectingForm = formulariosLeads.sesiones.has(selectingFormStr);
    if (wasSelectingForm) {
        formulariosLeads.sesiones.delete(selectingFormStr);
    }

    // 2.2 Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) {
          await whatsappClient.enviarMensaje(mensaje.from, respuesta);
          estadisticas.registrarMensajeEnviado();
      }
      return;
    }

    // 2.3 Verificar alertas urgentes y oportunidades
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta?.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje, contacto);
      return;
    } else if (alerta?.tipo === 'oportunidad') {
      // Oportunidad -> Notify admin but don't pause bot unconditionally yet
      if (ENV.admin.numero) {
          const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
          const aviso = `💡 *NUEVA OPORTUNIDAD DETECTADA*\n\n` +
                        `👤 ${contacto?.pushname || 'Usuario'}\n` +
                        `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                        `💬 "${mensaje.body}"\n\n` +
                        `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
          await whatsappClient.enviarMensaje(numeroAdmin, aviso);
      }
    }

    const bodyStr = typeof mensaje.body === 'string' ? mensaje.body.toLowerCase() : '';

    // Auto-detect form intention if not handled by auto-responses
    if (bodyStr.includes('formulario')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         formulariosLeads.sesiones.set(selectingFormStr, 'selecting_form');
         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         return;
    }

    // Check form selection by number logic (only if selecting_form was set right before)
    if (wasSelectingForm && /^\d+$/.test(mensaje.body?.trim())) {
        const idx = parseInt(mensaje.body.trim()) - 1;
        const forms = formulariosLeads.obtenerFormularios();
        if (idx >= 0 && idx < forms.length) {
             const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
             await whatsappClient.enviarMensaje(mensaje.from, init);
             estadisticas.registrarMensajeEnviado();
             return;
        }
    }

    // 2.4 Respuestas automáticas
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