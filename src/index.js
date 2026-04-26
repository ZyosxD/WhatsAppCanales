import { ENV, validarConfiguracion } from './utils/env.js';
import { log } from './utils/logger.js';
import { whatsappClient } from './modules/whatsappClient.js';
import { reenvioManager } from './modules/reenvio.js';
import { controlHumano } from './modules/controlHumano.js';
import { alertasAdmin } from './modules/alertasAdmin.js';
import { respuestasAutomaticas } from './modules/respuestasAutomaticas.js';
import { formulariosLeads } from './modules/formulariosLeads.js';
import { estadisticas } from './modules/estadisticas.js';
import { menu } from './modules/menu.js';
// Reportes and MensajesProgramados initialize via their constructors globally

async function procesarMensajeEntrante(mensaje) {
  estadisticas.registrarMensajeRecibido();

  const esGrupo = mensaje.from.includes('@g.us');
  const esCanal = mensaje.from.includes('@newsletter');

  // 1. Reenvío de canales
  if (esCanal || esGrupo) {
      if (reenvioManager.config.canalOrigenId && mensaje.from === reenvioManager.config.canalOrigenId) {
          await reenvioManager.procesarMensaje(mensaje);
      }
      return; // Do not process channel/group messages further for auto-replies
  }

  // 2. Chats privados
  if (!esGrupo && !esCanal) {
      // Verificar pausa (control humano)
      if (controlHumano.estaEnPausa(mensaje.from)) {
          return; // No responder
      }

      // Hack for CLI selection vs Form selection. If it's pure number we check if they are in form selection
      const isSelectingForm = formulariosLeads.sesiones.has(`${mensaje.from}_selecting_form`);

      // Verificar formulario activo
      if (formulariosLeads.tieneSesionActiva(mensaje.from)) {
          const respuesta = await formulariosLeads.procesarRespuesta(mensaje.from, mensaje.body);
          if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
          return;
      }

      if (isSelectingForm) {
          const num = parseInt(mensaje.body.trim(), 10);
          const forms = formulariosLeads.obtenerFormularios();
          if (!isNaN(num) && num >= 1 && num <= forms.length) {
              const selectedForm = forms[num - 1];
              const contact = await mensaje.getContact();

              // Clear selecting state
              formulariosLeads.sesiones.delete(`${mensaje.from}_selecting_form`);

              const preg1 = formulariosLeads.iniciarFormulario(mensaje.from, selectedForm.id, contact);
              if (preg1) await whatsappClient.enviarMensaje(mensaje.from, `Has seleccionado: ${selectedForm.nombre}\n\n${preg1}`);
          } else {
              await whatsappClient.enviarMensaje(mensaje.from, 'Por favor selecciona un número de la lista válido.');
          }
          return;
      }

      // Verificar alertas urgentes
      const contacto = await mensaje.getContact();
      const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
      if (alerta?.tipo === 'urgente') {
          await controlHumano.notificarMensajeUrgente(mensaje, contacto);
          return;
      }

      // Detect Intent: Want info/form?
      const bodyLower = (mensaje.body || '').toLowerCase();
      if (bodyLower.includes('quiero informacion') || bodyLower.includes('quiero información')) {
          const forms = formulariosLeads.obtenerFormularios();
          let formMenu = 'Por favor selecciona el tipo de información que buscas:\n';
          forms.forEach((f, idx) => {
              formMenu += `${idx + 1}. ${f.nombre}\n`;
          });

          formulariosLeads.sesiones.set(`${mensaje.from}_selecting_form`, true);
          await whatsappClient.enviarMensaje(mensaje.from, formMenu);
          return;
      }

      // Respuestas automáticas
      if (respuestasAutomaticas.debeResponder(mensaje.body)) {
          const respuesta = respuestasAutomaticas.procesarMensaje(mensaje.body, mensaje.from);
          if (respuesta) await whatsappClient.enviarMensaje(mensaje.from, respuesta);
      }
  }
}

async function iniciarSistema() {
  log.banner();

  const val = validarConfiguracion();
  if (!val.valido) {
      val.errores.forEach(e => log.error(e));
      process.exit(1);
  }
  val.errores.forEach(e => log.warn(e)); // Warnings

  // Setup graceful shutdown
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

  // Attach message listener
  whatsappClient.client.on('message', procesarMensajeEntrante);

  // Initialize
  await whatsappClient.inicializar();

  // Start CLI Menu
  // Wait a bit for auth/qr
  setTimeout(() => {
      if (whatsappClient.estaConectado()) {
          menu.mostrarMenuPrincipal();
      } else {
         // wait for ready event
         whatsappClient.client.once('ready', () => {
             menu.mostrarMenuPrincipal();
         });
      }
  }, 3000);
}

iniciarSistema();
