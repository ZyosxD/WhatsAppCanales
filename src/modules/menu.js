import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
import fs from 'fs';
import reportes from './reportes.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import mensajesProgramados from './mensajesProgramados.js';

class Menu {
  async mostrarMenuPrincipal() {
    console.clear();
    log.banner();

    const respuesta = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Seleccione una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Seleccionar canal origen', value: 'config_origen' },
          { name: '👥 Seleccionar grupos destino', value: 'config_destino' },
          { name: `▶️  ${reenvioManager.config.activo ? 'Detener' : 'Iniciar'} reenvío`, value: 'toggle_reenvio' },

          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '📅 Mensajes programados', value: 'mensajes_prog' },
          { name: '📝 Leads capturados', value: 'ver_leads' },
          { name: '🎛️  Control humano / Pausas', value: 'control_humano' },

          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📊 Ver estadísticas', value: 'ver_stats' },
          { name: '📨 Enviar reporte ahora', value: 'enviar_reporte' },

          new inquirer.Separator('─── SISTEMA ───'),
          { name: '❌ Salir', value: 'salir' }
        ]
      }
    ]);

    await this.procesarOpcion(respuesta.opcion);
  }

  async procesarOpcion(opcion) {
    switch (opcion) {
      case 'config_origen':
        await this.configurarOrigen();
        break;
      case 'config_destino':
        await this.configurarDestino();
        break;
      case 'toggle_reenvio':
        const estado = reenvioManager.toggleActivo();
        log.success(`Reenvío ${estado ? 'ACTIVADO' : 'DESACTIVADO'}`);
        await this.pausa();
        break;
      case 'ver_leads':
          await this.menuLeads();
          break;
      case 'mensajes_prog':
          await this.menuMensajesProg();
          break;
      case 'control_humano':
          await this.menuControlHumano();
          break;
      case 'ver_stats':
        log.estado(estadisticas.obtenerEstadisticas());
        await this.pausa();
        break;
      case 'enviar_reporte':
        await reportes.generarYEnviarReporte();
        await this.pausa();
        break;
      case 'salir':
        log.info('Cerrando...');
        process.exit(0);
        break;
      default:
        log.info('Opción en desarrollo...');
        await this.pausa();
    }
    this.mostrarMenuPrincipal();
  }

  async configurarOrigen() {
      log.info('Cargando canales...');
      const canales = await whatsappClient.obtenerCanales();

      if (canales.length === 0) {
          log.warn('No se encontraron canales (newsletters).');
          await this.pausa();
          return;
      }

      const respuesta = await inquirer.prompt([
          {
              type: 'list',
              name: 'canal',
              message: 'Seleccione el canal origen:',
              choices: canales.map(c => ({ name: c.name, value: { id: c.id._serialized, name: c.name } }))
          }
      ]);

      reenvioManager.config.canalOrigenId = respuesta.canal.id;
      reenvioManager.config.canalOrigenNombre = respuesta.canal.name;
      reenvioManager.guardarConfiguracion();
      log.success(`Origen configurado: ${respuesta.canal.name}`);
      await this.pausa();
  }

  async configurarDestino() {
      log.info('Cargando grupos...');
      const grupos = await whatsappClient.obtenerGrupos();

      if (grupos.length === 0) {
          log.warn('No se encontraron grupos.');
          await this.pausa();
          return;
      }

      const respuesta = await inquirer.prompt([
          {
              type: 'checkbox',
              name: 'grupos',
              message: 'Seleccione los grupos destino:',
              choices: grupos.map(g => ({
                  name: `[${g.participantes}] ${g.nombre} ${g.puedoEscribir ? '' : '(Solo Admins)'}`,
                  value: { id: g.id, nombre: g.nombre },
                  checked: reenvioManager.config.gruposDestino.some(d => d.id === g.id)
              }))
          }
      ]);

      reenvioManager.config.gruposDestino = respuesta.grupos;
      reenvioManager.guardarConfiguracion();
      log.success(`${respuesta.grupos.length} grupos configurados.`);
      await this.pausa();
  }

  async menuControlHumano() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Control Humano:',
              choices: [
                  { name: '📋 Ver contactos en pausa', value: 'ver' },
                  { name: '▶️  Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
                  { name: `⏱️  Cambiar días de pausa (${controlHumano.config.diasPausaDefault})`, value: 'dias_pausa' },
                  { name: `🔔 ${controlHumano.config.notificarInstantaneo ? 'Desactivar' : 'Activar'} notificación`, value: 'toggle_notif' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(controlHumano.contactosEnPausa);
          await this.pausa();
      } else if (resp.opcion === 'reactivar') {
          const paused = Object.values(controlHumano.contactosEnPausa);
           if (paused.length === 0) {
              log.info('No hay contactos en pausa.');
              await this.pausa();
              return;
          }

          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione contacto a reactivar:',
                  choices: paused.map(c => ({ name: `${c.nombre} (${c.diasPausa}d) - ${c.motivo}`, value: c.oderId || c.id }))
              }
          ]);

          delete controlHumano.contactosEnPausa[sel.id];
          controlHumano.guardarDatos();
          log.success('Contacto reactivado.');
          await this.pausa();
      } else if (resp.opcion === 'pausar') {
          const params = await inquirer.prompt([
              { type: 'input', name: 'from', message: 'Número de WhatsApp (ej. 1234567890):' },
              { type: 'input', name: 'nombre', message: 'Nombre del contacto:' },
              { type: 'input', name: 'motivo', message: 'Motivo de pausa:' }
          ]);
          await controlHumano.pausarContacto(`${params.from}@c.us`, params.nombre, params.from, params.motivo);
          await this.pausa();
      } else if (resp.opcion === 'dias_pausa') {
          const val = await inquirer.prompt([{ type: 'number', name: 'dias', message: 'Nuevos días de pausa por defecto:' }]);
          if (val.dias && val.dias > 0) {
              controlHumano.config.diasPausaDefault = val.dias;
              controlHumano.guardarDatos();
              log.success(`Días de pausa actualizados a ${val.dias}`);
          }
          await this.pausa();
      } else if (resp.opcion === 'toggle_notif') {
          controlHumano.config.notificarInstantaneo = !controlHumano.config.notificarInstantaneo;
          controlHumano.guardarDatos();
          log.success(`Notificaciones instantáneas ${controlHumano.config.notificarInstantaneo ? 'ACTIVADAS' : 'DESACTIVADAS'}`);
          await this.pausa();
      }
  }

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '✅ Marcar como contactado', value: 'contactar' },
                  { name: '📤 Exportar leads', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'contactar') {
          const leads = formulariosLeads.leads.filter(l => l.estado !== 'contactado');
          if (leads.length === 0) {
              log.info('No hay leads pendientes.');
              await this.pausa();
              return;
          }

          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione lead contactado:',
                  choices: leads.map(l => ({ name: `${l.contacto.nombre} (${l.contacto.numero})`, value: l.id }))
              }
          ]);

          const lead = formulariosLeads.leads.find(l => l.id === sel.id);
          if (lead) {
              lead.estado = 'contactado';
              formulariosLeads.guardarDatos();
              log.success('Lead marcado como contactado.');
          }
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          if (formulariosLeads.leads.length === 0) {
              log.info('No hay leads para exportar.');
              await this.pausa();
              return;
          }

          let csv = 'ID,Formulario,Nombre,Numero,Fecha,Estado\n';
          formulariosLeads.leads.forEach(l => {
              csv += `${l.id},${l.formulario},${l.contacto.nombre},${l.contacto.numero},${l.fechaCaptura},${l.estado}\n`;
          });

          fs.writeFileSync('leads_export.csv', csv);
          log.success('Leads exportados a leads_export.csv');
          await this.pausa();
      }
  }

  async menuMensajesProg() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Mensajes Programados:',
              choices: [
                  { name: '📋 Ver mensajes programados', value: 'ver' },
                  { name: '➕ Agregar mensaje programado', value: 'agregar' },
                  { name: '❌ Eliminar mensaje programado', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(mensajesProgramados.programaciones);
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          const params = await inquirer.prompt([
              { type: 'input', name: 'mensaje', message: 'Mensaje a enviar:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es recurrente (diario)?', default: false },
          ]);

          let horaRecurrente = null;
          let fechaHora = null;

          if (params.recurrente) {
              const r = await inquirer.prompt([{ type: 'input', name: 'hora', message: 'Hora recurrente (HH:MM):' }]);
              horaRecurrente = r.hora;
          } else {
              const r = await inquirer.prompt([{ type: 'input', name: 'fechaHora', message: 'Fecha y hora (YYYY-MM-DDTHH:MM:SS):' }]);
              fechaHora = r.fechaHora;
          }

          const g = await whatsappClient.obtenerGrupos();
          if (g.length === 0) {
              log.warn('No hay grupos disponibles para enviar el mensaje.');
              await this.pausa();
              return;
          }

          const selGrupos = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'destinos',
                  message: 'Seleccione destinos:',
                  choices: g.map(gr => ({ name: gr.nombre, value: gr.id }))
              }
          ]);

          mensajesProgramados.agregarProgramacion({
              id: `prog_${Date.now()}`,
              mensaje: params.mensaje,
              destinos: selGrupos.destinos,
              recurrente: params.recurrente,
              horaRecurrente,
              fechaHora,
              activo: true
          });
          log.success('Mensaje programado agregado.');
          await this.pausa();
      } else if (resp.opcion === 'eliminar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.info('No hay mensajes programados.');
              await this.pausa();
              return;
          }

          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione mensaje a eliminar:',
                  choices: mensajesProgramados.programaciones.map(p => ({ name: `[${p.id}] ${p.mensaje.substring(0,20)}...`, value: p.id }))
              }
          ]);

          mensajesProgramados.eliminarProgramacion(sel.id);
          log.success('Mensaje programado eliminado.');
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
