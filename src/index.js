import { ENV, validarConfiguracion } from './utils/env.js';
import log from './utils/logger.js';
import { whatsappClient } from './modules/whatsappClient.js';
import { reenvioManager } from './modules/reenvio.js';
import { respuestasAutomaticas } from './modules/respuestasAutomaticas.js';
import { alertasAdmin } from './modules/alertasAdmin.js';
import { formulariosLeads } from './modules/formulariosLeads.js';
import { controlHumano } from './modules/controlHumano.js';
import { estadisticas } from './modules/estadisticas.js';
import { menu } from './modules/menu.js';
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
  // Optimize: Only process group message if group matches canalOrigenId
  if (esCanal || (esGrupo && reenvioManager.config.canalOrigenId === mensaje.from)) {
    reenvioManager.procesarMensaje(mensaje);
    return;
  }

  if (esGrupo) return; // Ignore other group messages

  // 2. Chats privados (Strict sequential processing)
  if (!esGrupo && !esCanal) {

    // 1) Non-string type guard
    if (typeof mensaje.body !== 'string') {
        mensaje.body = '';
    }

    // 2) Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return; // Do not respond
    }

    let contacto = null;
    try {
        contacto = await mensaje.getContact();
    } catch (e) {}

    // 3) Form selection collision logic
    const selectingFormKey = `${mensaje.from}_selecting_form`;
    if (formulariosLeads.sesiones.has(selectingFormKey)) {
         if (/^\d+$/.test(mensaje.body.trim())) {
            const idx = parseInt(mensaje.body.trim()) - 1;
            const forms = formulariosLeads.obtenerFormularios();
            if (idx >= 0 && idx < forms.length) {
                 formulariosLeads.sesiones.delete(selectingFormKey);
                 const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                 await whatsappClient.enviarMensaje(mensaje.from, init);
                 estadisticas.registrarMensajeEnviado();
                 return;
            } else {
                 await whatsappClient.enviarMensaje(mensaje.from, "Opción inválida. Intenta nuevamente.");
                 return;
            }
        } else {
            // Unset key if input is not numeric to prevent poison
            formulariosLeads.sesiones.delete(selectingFormKey);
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
    if (!alertasAdmin.enHorarioSilencioso()) {
        const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
        if (alerta) {
            estadisticas.registrarAlerta(alerta.tipo);
            if (alerta.tipo === 'urgente') {
              await controlHumano.notificarMensajeUrgente(mensaje);
              return;
            }
            if (alerta.tipo === 'oportunidad') {
                if (ENV.admin.numero) {
                   const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
                   await whatsappClient.enviarMensaje(numeroAdmin, `🔔 *OPORTUNIDAD DETECTADA*\n\nUsuario: ${contacto ? contacto.pushname : 'Desconocido'}\nNúmero: ${mensaje.from.replace('@c.us', '')}\nMensaje: "${mensaje.body}"`);
                }
            }
        }
    }

    // 6) Auto-detect form intention if not handled by auto-responses
    if (mensaje.body.toLowerCase().includes('formulario') || mensaje.body.toLowerCase().includes('quiero información')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         formulariosLeads.sesiones.set(selectingFormKey, true); // Set temporary state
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
