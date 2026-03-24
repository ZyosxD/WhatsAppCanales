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
    if (typeof mensaje.body !== 'string') {
        return; // Guard against non-string media body types
    }

    const contacto = await mensaje.getContact();

    // Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      estadisticas.registrarMensajeEnviado();
      return;
    }

    // Check form selection by number logic BEFORE auto-responses
    if (formulariosLeads.sesiones.has(`${mensaje.from}_selecting_form`)) {
        if (/^\d+$/.test(mensaje.body.trim())) {
            const idx = parseInt(mensaje.body.trim()) - 1;
            const forms = formulariosLeads.obtenerFormularios();
            if (idx >= 0 && idx < forms.length) {
                 formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);
                 const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                 await whatsappClient.enviarMensaje(mensaje.from, init);
                 estadisticas.registrarMensajeEnviado();
                 return;
            }
        }
        // If not a valid selection, remove selection state and continue normal processing
        formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);
    }

    // Auto-detect form intention
    if (mensaje.body.toLowerCase().includes('formulario') || mensaje.body.toLowerCase().includes('quiero información')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, true);
         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         return;
    }

    // Verificar alertas admin
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta) {
        if (alerta.tipo === 'urgente') {
            await controlHumano.notificarMensajeUrgente(mensaje, contacto);
            estadisticas.registrarAlertaUrgente();
            return;
        } else if (alerta.tipo === 'oportunidad') {
            estadisticas.registrarAlertaOportunidad();
            if (!alerta.suprimirNotificacion && ENV.admin.numero) {
                const numAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
                await whatsappClient.enviarMensaje(numAdmin, `🌟 *OPORTUNIDAD DETECTADA*\n\n👤 ${contacto.pushname || 'Usuario'}\n📞 wa.me/${mensaje.from.replace('@c.us', '')}\n💬 "${mensaje.body}"`);
            }
        } else if (alerta.tipo === 'importante') {
            estadisticas.registrarAlertaImportante();
        }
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
