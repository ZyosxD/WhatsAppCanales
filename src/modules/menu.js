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
        const estado = await reenvioManager.toggleActivo();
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

  async menuMensajesProgramados() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Mensajes Programados:',
              choices: [
                  { name: '📋 Ver mensajes', value: 'ver' },
                  { name: '➕ Agregar mensaje', value: 'agregar' },
                  { name: '❌ Eliminar mensaje', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(mensajesProgramados.programaciones.map(p => ({
              ID: p.id,
              Recurrente: p.recurrente,
              'Hora/Fecha': p.recurrente ? p.horaRecurrente : p.fechaHora,
              Activo: p.activo
          })));
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          const vals = await inquirer.prompt([
              { type: 'input', name: 'mensaje', message: 'Mensaje a enviar:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es recurrente diario?' }
          ]);
          let horaRecurrente, fechaHora;
          if (vals.recurrente) {
              const r = await inquirer.prompt([{ type: 'input', name: 'hora', message: 'Hora (HH:mm):' }]);
              horaRecurrente = r.hora;
          } else {
              const r = await inquirer.prompt([{ type: 'input', name: 'fecha', message: 'Fecha y hora (YYYY-MM-DDTHH:mm):' }]);
              fechaHora = r.fecha;
          }

          log.info('Cargando grupos para destinos...');
          const grupos = await whatsappClient.obtenerGrupos();
          if (grupos.length === 0) {
              log.warn('No hay grupos disponibles.');
              await this.pausa();
              return;
          }

          const rDest = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'destinos',
                  message: 'Seleccione grupos destino:',
                  choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
              }
          ]);

          if (rDest.destinos.length > 0) {
              const prog = {
                  id: `prog_${Date.now()}`,
                  mensaje: vals.mensaje,
                  destinos: rDest.destinos,
                  recurrente: vals.recurrente,
                  horaRecurrente: horaRecurrente,
                  fechaHora: fechaHora ? new Date(fechaHora).toISOString() : null,
                  activo: true
              };
              await mensajesProgramados.agregarProgramacion(prog);
              log.success('Mensaje programado agregado.');
          }
          await this.pausa();
      } else if (resp.opcion === 'eliminar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.info('No hay programaciones para eliminar.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione mensaje a eliminar:',
                  choices: mensajesProgramados.programaciones.map(p => ({
                      name: `${p.id} - ${p.recurrente ? 'Diario ' + p.horaRecurrente : p.fechaHora}`,
                      value: p.id
                  }))
              }
          ]);
          await mensajesProgramados.eliminarProgramacion(sel.id);
          log.success('Mensaje eliminado.');
          await this.pausa();
      }
  }

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Gestión de Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '✅ Marcar como contactado', value: 'contactado' },
                  { name: '📤 Exportar leads (CSV)', value: 'exportar' },
                  { name: '⚙️  Configurar formularios', value: 'configurar_forms' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'contactado') {
          const leadsNuevos = formulariosLeads.leads.filter(l => l.estado !== 'contactado');
          if (leadsNuevos.length === 0) {
              log.info('No hay leads pendientes por contactar.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione lead a marcar:',
                  choices: leadsNuevos.map(l => ({ name: `${l.contacto.nombre} - ${l.formulario}`, value: l.id }))
              }
          ]);
          const lead = formulariosLeads.leads.find(l => l.id === sel.id);
          if (lead) {
              lead.estado = 'contactado';
              await formulariosLeads.guardarDatos();
              log.success('Lead marcado como contactado.');
          }
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          try {
              const fs = await import('fs/promises');
              let csv = 'ID,Formulario,Nombre,Teléfono,Fecha,Estado\n';
              for (const lead of formulariosLeads.leads) {
                  csv += `${lead.id},${lead.formulario},${lead.contacto.nombre},${lead.contacto.numero},${lead.fechaCaptura},${lead.estado}\n`;
              }
              await fs.writeFile('leads_export.csv', csv);
              log.success('Leads exportados a leads_export.csv');
          } catch (e) {
              log.error('Error al exportar leads', e);
          }
          await this.pausa();
      } else if (resp.opcion === 'configurar_forms') {
          log.info('Configuración de formularios avanzada. Edite src/modules/formulariosLeads.js directamente o implemente esta característica.');
          await this.pausa();
      }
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
                  { name: '⏸️  Pausar contacto manualmente', value: 'pausar_manual' },
                  { name: '⏱️  Cambiar días de pausa', value: 'cambiar_dias' },
                  { name: '🔔 Activar/Desactivar notificación', value: 'toggle_notificacion' },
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

          delete controlHumano.contactosEnPausa[sel.id];
          await controlHumano.guardarDatos();
          log.success('Contacto reactivado.');
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const val = await inquirer.prompt([
              {
                  type: 'input',
                  name: 'dias',
                  message: 'Ingrese los días de pausa por defecto:',
                  default: controlHumano.config.diasPausaDefault
              }
          ]);
          controlHumano.config.diasPausaDefault = parseInt(val.dias) || 7;
          await controlHumano.guardarDatos();
          log.success(`Días de pausa cambiados a ${controlHumano.config.diasPausaDefault}`);
          await this.pausa();
      } else if (resp.opcion === 'toggle_notificacion') {
          controlHumano.config.notificarInstantaneo = !controlHumano.config.notificarInstantaneo;
          await controlHumano.guardarDatos();
          log.success(`Notificación instantánea ${controlHumano.config.notificarInstantaneo ? 'ACTIVADA' : 'DESACTIVADA'}`);
          await this.pausa();
      } else if (resp.opcion === 'pausar_manual') {
          const vals = await inquirer.prompt([
              { type: 'input', name: 'id', message: 'ID de WhatsApp (ej. 5551234567@c.us):' },
              { type: 'input', name: 'nombre', message: 'Nombre del contacto:' },
              { type: 'input', name: 'motivo', message: 'Motivo de pausa:' },
              { type: 'input', name: 'dias', message: `Días de pausa (default ${controlHumano.config.diasPausaDefault}):` }
          ]);
          if (vals.id && vals.nombre) {
              const dias = vals.dias ? parseInt(vals.dias) : null;
              await controlHumano.pausarContacto(vals.id, vals.nombre, vals.motivo || 'Manual', dias);
              log.success(`Contacto ${vals.nombre} pausado exitosamente.`);
          } else {
              log.warn('ID y Nombre son obligatorios.');
          }
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
