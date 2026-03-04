import { ENV, validarConfiguracion } from './utils/env.js';
import { log } from './utils/logger.js';
import { whatsappClient } from './modules/whatsappClient.js';
import { reenvioManager } from './modules/reenvio.js';
import { controlHumano } from './modules/controlHumano.js';
import { formulariosLeads } from './modules/formulariosLeads.js';
import { alertasAdmin } from './modules/alertasAdmin.js';
import { respuestasAutomaticas } from './modules/respuestasAutomaticas.js';
import { mensajesProgramados } from './modules/mensajesProgramados.js';
import { reportes } from './modules/reportes.js';
import { menuCLI } from './modules/menu.js';
import { estadisticas } from './modules/estadisticas.js';

async function procesarMensajeEntrante(mensaje) {
  try {
    const from = mensaje.from;
    const isBroadcast = from === 'status@broadcast';
    if (isBroadcast) return; // Ignorar estados de WhatsApp

    estadisticas.registrarMensajeRecibido();

    const esGrupo = from.includes('@g.us');
    const esCanal = from.includes('@newsletter');

    // 1. Reenvío de canales
    if (esCanal || esGrupo) {
      await reenvioManager.procesarMensaje(mensaje);
      return;
    }

    // 2. Chats privados
    if (!esGrupo && !esCanal) {
      // Evitar procesar mensajes multimedia (imágenes, audios) para respuestas textuales
      if (typeof mensaje.body !== 'string' && !mensaje.hasMedia) return;

      const contacto = await mensaje.getContact();

      // Verificar pausa (control humano)
      if (controlHumano.estaEnPausa(from)) {
        return; // No responder
      }

      // Verificar formulario activo
      if (formulariosLeads.tieneSesionActiva(from)) {
        const respuesta = await formulariosLeads.procesarRespuesta(mensaje, from);
        if (respuesta) await whatsappClient.enviarMensaje(from, respuesta);
        return;
      }

      // Verificar alertas urgentes / oportunidad
      const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
      if (alerta?.tipo === 'urgente' || alerta?.tipo === 'oportunidad') {
        return; // controlHumano/alertasAdmin ya lo manejan
      }

      // Check if it triggers a specific lead form via text (migracion/accidente/etc)
      if (typeof mensaje.body === 'string') {
        const texto = mensaje.body.toLowerCase().trim();
        for (const f of formulariosLeads.formularios) {
          if (f.activadores && f.activadores.some(a => texto.includes(a))) {
             const respuesta = formulariosLeads.iniciarFormulario(from, f.id, contacto);
             if (respuesta) {
               await whatsappClient.enviarMensaje(from, respuesta);
               return; // Exit here since we initiated a form
             }
          }
        }
      }

      // Respuestas automáticas y directorio
      if (respuestasAutomaticas.debeResponder(mensaje.body)) {
        const respuesta = respuestasAutomaticas.procesarMensaje(mensaje, contacto);
        if (respuesta) await whatsappClient.enviarMensaje(from, respuesta);
      }
    }
  } catch (error) {
    log.error('Error procesando mensaje entrante', error);
  }
}

async function iniciarApp() {
  log.banner();

  const configCheck = validarConfiguracion();
  if (!configCheck.valido) {
    configCheck.errores.forEach(err => log.error(err));
    process.exit(1);
  } else {
    configCheck.errores.forEach(err => log.warn(err));
  }

  // Inicializar servicios periódicos
  reportes.iniciarCron();
  mensajesProgramados.iniciarCron();

  // Configurar cliente WhatsApp
  whatsappClient.configurarEventos(procesarMensajeEntrante);
  await whatsappClient.inicializar();

  // Mostrar menú cuando el cliente esté listo
  const interval = setInterval(() => {
    if (whatsappClient.estaConectado()) {
      clearInterval(interval);
      setTimeout(() => {
        menuCLI.mostrarMenuPrincipal();
      }, 2000);
    }
  }, 1000);
}

// Manejar señales de terminación
process.on('SIGINT', async () => {
  log.warn('\nDeteniendo el bot...');
  if (whatsappClient.estaConectado()) {
    await whatsappClient.cerrar();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  log.warn('\nRecibida señal SIGTERM, deteniendo el bot...');
  if (whatsappClient.estaConectado()) {
    await whatsappClient.cerrar();
  }
  process.exit(0);
});

iniciarApp();
