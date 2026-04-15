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
  if (esCanal) {
    await reenvioManager.procesarMensaje(mensaje);
    return; // Canales origen
  }

  if (esGrupo) {
    if (reenvioManager.config.canalOrigenId === mensaje.from) {
      await reenvioManager.procesarMensaje(mensaje);
    }
    return; // Don't process other group logic unless needed
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
    if (typeof mensaje.body !== 'string') {
        mensaje.body = '';
    }

    // 1. Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    const contacto = await mensaje.getContact();

    // 2. Form selection state (temporary state before active session)
    const stateKey = `${mensaje.from}_selecting_form`;
    if (formulariosLeads.sesiones.has(stateKey)) {
        if (/^\d+$/.test(mensaje.body.trim())) {
            const idx = parseInt(mensaje.body.trim()) - 1;
            const forms = formulariosLeads.obtenerFormularios();
            if (idx >= 0 && idx < forms.length) {
                 const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                 await whatsappClient.enviarMensaje(mensaje.from, init);
                 estadisticas.registrarMensajeEnviado();
                 formulariosLeads.sesiones.delete(stateKey);
                 return;
            } else {
                 await whatsappClient.enviarMensaje(mensaje.from, "Opción inválida. Selecciona un número válido.");
                 return;
            }
        }
        // If not a number, clear state and continue to other logic
        formulariosLeads.sesiones.delete(stateKey);
    }

    // 3. Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      estadisticas.registrarMensajeEnviado();
      return;
    }

    // 4. Verificar alertas (urgente, importante, oportunidad)
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta) {
        estadisticas.registrarAlerta(alerta.tipo);
        if (alerta.tipo === 'urgente') {
          await controlHumano.notificarMensajeUrgente(mensaje);
          return;
        } else if (alerta.tipo === 'oportunidad') {
          // just notify admin but don't stop flow completely unless you want to
          if (ENV.admin.numero) {
              const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
              await whatsappClient.enviarMensaje(numeroAdmin, `💡 *OPORTUNIDAD DETECTADA*\n👤 ${contacto.pushname || 'Usuario'}\n📞 ${mensaje.from.replace('@c.us', '')}\n💬 "${mensaje.body}"\n👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`);
          }
        }
    }

    // 5. Auto-detect form intention if not handled by auto-responses
    if (mensaje.body.toLowerCase().includes('formulario')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         formulariosLeads.sesiones.set(stateKey, true); // set selecting state
         return;
    }

    // 6. Respuestas automáticas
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
