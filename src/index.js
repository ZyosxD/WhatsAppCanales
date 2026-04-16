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
        try {
            await procesarMensajeEntrante(mensaje);
        } catch (e) {
            log.error('Error procesando mensaje', e.message);
        }
    });

    process.on('SIGINT', async () => {
        log.info('\nApagando sistema...');
        await whatsappClient.cerrar();
        process.exit(0);
    });

  } catch (error) {
    log.error('Error fatal', error.message);
  }
}

async function procesarMensajeEntrante(mensaje) {
  const esGrupo = mensaje.from.includes('@g.us');
  const esCanal = mensaje.from.includes('@newsletter');

  estadisticas.registrarMensajeRecibido();

  // 1. Reenvío de canales y grupos (optimized matching)
  if (esCanal || (esGrupo && reenvioManager.config.canalOrigenId === mensaje.from)) {
    await reenvioManager.procesarMensaje(mensaje);
    return; // Don't process group messages further
  }

  if (esGrupo || esCanal) return;

  // 2. Chats privados (Strict sequential flow based on memory)

  // 2.1 Non-string type guard
  if (typeof mensaje.body !== 'string') {
      mensaje.body = '';
  }

  // 2.2 Control humano pause logic
  if (controlHumano.estaEnPausa(mensaje.from)) {
    return;
  }

  const from = mensaje.from;
  const body = mensaje.body.trim();
  let contacto;
  try {
      contacto = await mensaje.getContact();
  } catch(e) {}

  // 2.3 _selecting_form state logic handling (outside tieneSesionActiva)
  if (formulariosLeads.sesiones.has(`${from}_selecting_form`)) {
      if (/^\d+$/.test(body)) {
          const idx = parseInt(body) - 1;
          const forms = formulariosLeads.obtenerFormularios();
          if (idx >= 0 && idx < forms.length) {
               const initMsg = await formulariosLeads.iniciarFormulario(from, forms[idx].id, contacto);
               await whatsappClient.enviarMensaje(from, initMsg);
               estadisticas.registrarMensajeEnviado();
               return;
          }
      }
      // If invalid response while selecting, delete state so normal flow resumes
      formulariosLeads.sesiones.delete(`${from}_selecting_form`);
  }

  // 2.4 Active form session check
  if (formulariosLeads.tieneSesionActiva(from)) {
    const respuesta = await formulariosLeads.procesarRespuesta(from, body);
    if (respuesta) {
        await whatsappClient.enviarMensaje(from, respuesta);
        estadisticas.registrarMensajeEnviado();
    }
    return;
  }

  // 2.5 Alertas admin
  const alerta = await alertasAdmin.procesarMensaje(mensaje, contacto);
  if (alerta?.tipo === 'urgente') {
    await controlHumano.notificarMensajeUrgente(mensaje); // Notice: memory requires exact signature
    return;
  }

  // 2.6 Form intent auto-detect
  if (body.toLowerCase().includes('formulario')) {
       const forms = formulariosLeads.obtenerFormularios();
       let txt = "Selecciona un formulario:\n";
       forms.forEach((f, i) => txt += `${i+1}. ${f.nombre}\n`);

       formulariosLeads.sesiones.set(`${from}_selecting_form`, true);

       await whatsappClient.enviarMensaje(from, txt);
       estadisticas.registrarMensajeEnviado();
       return;
  }

  // 2.7 Respuestas automáticas
  if (respuestasAutomaticas.debeResponder(body, from)) {
    const respuesta = respuestasAutomaticas.procesarMensaje(body, from);
    if (respuesta) {
        await whatsappClient.enviarMensaje(from, respuesta);
        estadisticas.registrarMensajeEnviado();
        return;
    }
  }
}

main();
