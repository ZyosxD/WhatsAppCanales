import { log } from './utils/logger.js';
import { ENV, validarConfiguracion } from './utils/env.js';

import { whatsappClient } from './modules/whatsappClient.js';
import { estadisticas } from './modules/estadisticas.js';
import { reenvioManager } from './modules/reenvio.js';
import { formulariosLeads } from './modules/formulariosLeads.js';
import { controlHumano } from './modules/controlHumano.js';
import { respuestasAutomaticas } from './modules/respuestasAutomaticas.js';
import { alertasAdmin } from './modules/alertasAdmin.js';
import { mensajesProgramados } from './modules/mensajesProgramados.js';
import { reportes } from './modules/reportes.js';
import { menuCLI } from './modules/menu.js';

async function iniciarSistema() {
  log.banner();
  log.info('Inicializando sistema...');

  const configValid = validarConfiguracion();
  if (!configValid.valido) {
    configValid.errores.forEach(e => log.error(e));
    process.exit(1);
  }

  // Cargar estados persistentes
  await estadisticas.inicializar();
  await reenvioManager.inicializar();
  await controlHumano.inicializar();
  await formulariosLeads.inicializar();
  await respuestasAutomaticas.inicializar();
  await mensajesProgramados.inicializar();

  reportes.inicializar();

  // Configurar eventos WhatsApp
  whatsappClient.configurarEventos(procesarMensajeEntrante);

  try {
    await whatsappClient.inicializar();
    await whatsappClient.cargarChats();
    // Lanzar CLI solo después de que el bot está listo
    menuCLI.mostrarMenuPrincipal();
  } catch (error) {
    log.error('Error al iniciar cliente de WhatsApp', error);
  }
}

async function procesarMensajeEntrante(mensaje) {
  try {
    await estadisticas.registrarMensajeRecibido();

    const esGrupo = mensaje.from.includes('@g.us');
    const esCanal = mensaje.from.includes('@newsletter');

    // 1. Reenvío de canales y grupos
    if (esCanal || esGrupo) {
      if (reenvioManager.config.canalOrigenId && mensaje.from === reenvioManager.config.canalOrigenId) {
          await reenvioManager.procesarMensaje(mensaje);
      }
      return; // Stop processing further for groups/channels
    }

    // 2. Chats privados (Type guard to avoid crashes on media-only messages)
    // Se inicializa en cadena vacía si es undefined o no-string para permitir notificaciones o continuar flujo
    if (typeof mensaje.body !== 'string') {
       mensaje.body = '';
    }

    // Flujo para chats privados
    // A. Control Humano
    if (controlHumano.estaEnPausa(mensaje.from)) {
      return; // No responder
    }

    // Si el mensaje es puramente multimedia (body vacío) y está en pausa, ya se filtró arriba.
    // Si no está en pausa, no procesaremos comandos de texto vacíos, pero permitiremos que
    // el sistema registre que hubo una interacción si es necesario en un futuro.
    if (mensaje.body === '') {
        return;
    }

    // B. Selección de formulario pendiente
    if (formulariosLeads.sesiones.has(`${mensaje.from}_selecting_form`)) {
      const numForm = parseInt(mensaje.body.trim(), 10);
      if (!isNaN(numForm) && numForm > 0 && numForm <= formulariosLeads.formularios.length) {
         formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);
         const idForm = formulariosLeads.formularios[numForm - 1].id;
         const respForm = formulariosLeads.iniciarFormulario(mensaje.from, idForm);
         if (respForm) await whatsappClient.enviarMensaje(mensaje.from, respForm);
      } else {
         await whatsappClient.enviarMensaje(mensaje.from, '❌ Selección inválida. Por favor envía un número válido.');
      }
      return;
    }

    // C. Continuar formulario activo
    if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
      const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      return;
    }

    // D. Alertas (Detecta y pausa si es urgente)
    const alerta = await alertasAdmin.procesarMensaje(mensaje);
    if (alerta && alerta.tipo === 'urgente') {
      await controlHumano.notificarMensajeUrgente(mensaje);
      return;
    }

    // E. Detectar intención de formulario
    // Auto-detect 'formulario' intention
    const bodyLower = mensaje.body.toLowerCase();
    if (bodyLower.includes('quiero informacion') || bodyLower.includes('formulario')) {
       formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, true);
       const menuForms = formulariosLeads.getMenuFormularios();
       await whatsappClient.enviarMensaje(mensaje.from, menuForms);
       return;
    }

    // F. Respuestas automáticas
    if (respuestasAutomaticas.debeResponder(mensaje.body)) {
      const respuesta = respuestasAutomaticas.procesarMensaje(mensaje);
      if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
    }

  } catch (error) {
    log.error('Error procesando mensaje entrante', error);
  }
}

// Manejo de señales para cierre limpio
process.on('SIGINT', async () => {
  log.info('\nCerrando sistema...');
  await whatsappClient.cerrar();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  log.info('\nCerrando sistema...');
  await whatsappClient.cerrar();
  process.exit(0);
});

iniciarSistema();
