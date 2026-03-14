import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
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
      case 'mensajes_prog':
          await this.menuMensajesProgramados();
          break;
      case 'ver_leads':
          await this.menuLeads();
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

  async menuMensajesProgramados() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Mensajes Programados:',
              choices: [
                  { name: '📋 Listar', value: 'listar' },
                  { name: '➕ Agregar', value: 'agregar' },
                  { name: '❌ Eliminar', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'listar') {
          log.estado(mensajesProgramados.programaciones);
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          const input = await inquirer.prompt([
              { type: 'input', name: 'id', message: 'ID del mensaje (ej: prog_1):' },
              { type: 'input', name: 'mensaje', message: 'Mensaje a enviar:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es recurrente (diario)?' }
          ]);

          let scheduleInfo = {};
          if (input.recurrente) {
              scheduleInfo = await inquirer.prompt([
                  { type: 'input', name: 'horaRecurrente', message: 'Hora (HH:mm, ej: 09:00):' }
              ]);
          } else {
              scheduleInfo = await inquirer.prompt([
                  { type: 'input', name: 'fechaHora', message: 'Fecha y Hora (YYYY-MM-DDTHH:mm:ss.000Z):' }
              ]);
          }

          const newProg = {
              id: input.id,
              mensaje: input.mensaje,
              destinos: reenvioManager.config.gruposDestino.map(g => g.id),
              recurrente: input.recurrente,
              horaRecurrente: scheduleInfo.horaRecurrente,
              fechaHora: scheduleInfo.fechaHora,
              activo: true
          };

          mensajesProgramados.agregarProgramacion(newProg);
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
                  choices: mensajesProgramados.programaciones.map(p => ({ name: p.id, value: p.id }))
              }
          ]);
          mensajesProgramados.eliminarProgramacion(sel.id);
          log.success('Mensaje programado eliminado.');
          await this.pausa();
      }
  }

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Leads Capturados:',
              choices: [
                  { name: '📋 Ver leads', value: 'ver' },
                  { name: '📤 Exportar leads', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          import('fs').then(fs => {
             const csv = ['id,formulario,contacto,fecha'].concat(formulariosLeads.leads.map(l => `${l.id},${l.formulario},${l.contacto.numero},${l.fechaCaptura}`)).join('\n');
             fs.writeFileSync('leads_export.csv', csv);
             log.success('Leads exportados a leads_export.csv');
          });
          await this.pausa();
      }
  }

  async menuControlHumano() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Control Humano:',
              choices: [
                  { name: '📋 Ver contactos en pausa', value: 'ver' },
                  { name: '▶️ Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️ Pausar contacto manualmente', value: 'pausar' },
                  { name: `⏱️ Cambiar días de pausa (${controlHumano.config.diasPausaDefault})`, value: 'cambiar_dias' },
                  { name: `🔔 Activar/Desactivar notificación (${controlHumano.config.notificarInstantaneo ? 'Activado' : 'Desactivado'})`, value: 'toggle_notif' },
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
                  choices: paused.map(c => ({ name: `${c.nombre} (${c.diasPausa}d) - ${c.motivo}`, value: c.id }))
              }
          ]);

          controlHumano.reactivarContacto(sel.id);
          log.success('Contacto reactivado.');
          await this.pausa();
      } else if (resp.opcion === 'pausar') {
          log.info('Funcionalidad en desarrollo para la CLI.');
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const input = await inquirer.prompt([
              { type: 'number', name: 'dias', message: 'Nuevos días de pausa:', default: controlHumano.config.diasPausaDefault }
          ]);
          controlHumano.setDiasPausa(input.dias);
          log.success(`Días de pausa actualizados a ${input.dias}`);
          await this.pausa();
      } else if (resp.opcion === 'toggle_notif') {
          controlHumano.setNotificacionInstantanea(!controlHumano.config.notificarInstantaneo);
          log.success(`Notificaciones ${controlHumano.config.notificarInstantaneo ? 'activadas' : 'desactivadas'}`);
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
