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

    // 1. Verificar pausa (control humano)
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return;
    }

    // 2. Form state: selecting form
    const selectionKey = `${mensaje.from}_selecting_form`;
    if (formulariosLeads.sesiones.get(selectionKey)) {
        if (/^\d+$/.test(mensaje.body.trim())) {
            const idx = parseInt(mensaje.body.trim()) - 1;
            const forms = formulariosLeads.obtenerFormularios();
            if (idx >= 0 && idx < forms.length) {
                 formulariosLeads.sesiones.delete(selectionKey);
                 const init = await formulariosLeads.iniciarFormulario(mensaje.from, forms[idx].id, contacto);
                 await whatsappClient.enviarMensaje(mensaje.from, init);
                 estadisticas.registrarMensajeEnviado();
                 return;
            }
        }
        // If they don't select a valid number, we delete the state and continue normal flow
        formulariosLeads.sesiones.delete(selectionKey);
    }

    // 3. Verificar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      estadisticas.registrarMensajeEnviado();
      return;
    }

    // 4. Verificar alertas urgentes
    const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
    if (alerta?.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje, contacto);
      return;
    } else if (alerta?.tipo === 'oportunidad' || alerta?.tipo === 'importante') {
         // Notify admin without pausing
         if (ENV.admin.numero) {
              const numeroAdmin = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
              const aviso = `🚨 *ALERTA ${alerta.tipo.toUpperCase()}*\n\n` +
                            `👤 ${contacto.pushname || 'Usuario'}\n` +
                            `📞 ${mensaje.from.replace('@c.us', '')}\n` +
                            `💬 "${mensaje.body}"\n\n` +
                            `👆 https://wa.me/${mensaje.from.replace('@c.us', '')}`;
              await whatsappClient.enviarMensaje(numeroAdmin, aviso);
         }
    }

    // 5. Auto-detect form intention
    if (mensaje.body.toLowerCase().includes('formulario') || mensaje.body.toLowerCase().includes('quiero información')) {
         const forms = formulariosLeads.obtenerFormularios();
         let txt = "Selecciona un formulario:\n";
         forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);
         await whatsappClient.enviarMensaje(mensaje.from, txt);
         estadisticas.registrarMensajeEnviado();
         formulariosLeads.sesiones.set(selectionKey, true);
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
