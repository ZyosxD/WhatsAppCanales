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
                  { name: '📋 Ver programaciones', value: 'ver' },
                  { name: '➕ Nueva programación', value: 'crear' },
                  { name: '🗑️  Eliminar programación', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          const progs = mensajesProgramados.obtenerProgramaciones();
          if (progs.length === 0) log.info('No hay mensajes programados.');
          else {
              log.estado(progs.map(p => ({
                  ID: p.id,
                  Mensaje: p.mensaje.substring(0, 20) + '...',
                  Tipo: p.recurrente ? `Recurrente (${p.horaRecurrente})` : `Fecha (${p.fechaHora ? new Date(p.fechaHora).toLocaleString() : 'N/A'})`,
                  Destinos: p.destinos.length,
                  Estado: p.activo ? 'Activo' : 'Inactivo'
              })));
          }
          await this.pausa();
      } else if (resp.opcion === 'crear') {
          await this.crearProgramacion();
      } else if (resp.opcion === 'eliminar') {
          await this.eliminarProgramacion();
      }
  }

  async crearProgramacion() {
      log.info('Cargando grupos...');
      const grupos = await whatsappClient.obtenerGrupos();
      if (grupos.length === 0) {
          log.warn('No hay grupos disponibles.');
          await this.pausa();
          return;
      }
      const selGrupos = await inquirer.prompt([{
          type: 'checkbox',
          name: 'grupos',
          message: 'Seleccione grupos destino:',
          choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
      }]);

      if (selGrupos.grupos.length === 0) return;

      const msg = await inquirer.prompt([{
          type: 'input',
          name: 'texto',
          message: 'Escribe el mensaje a enviar:'
      }]);

      const tipo = await inquirer.prompt([{
          type: 'list',
          name: 'tipo',
          message: 'Tipo de programación:',
          choices: [
              { name: 'Fecha y Hora específica', value: 'fecha' },
              { name: 'Recurrente (Diario)', value: 'recurrente' }
          ]
      }]);

      let fechaHora = null;
      let horaRecurrente = null;
      let recurrente = false;

      if (tipo.tipo === 'fecha') {
          const fecha = await inquirer.prompt([{
              type: 'input',
              name: 'val',
              message: 'Fecha y Hora (YYYY-MM-DD HH:MM):',
              validate: (val) => !isNaN(Date.parse(val)) || 'Formato inválido'
          }]);
          fechaHora = fecha.val;
      } else {
          recurrente = true;
          const hora = await inquirer.prompt([{
              type: 'input',
              name: 'val',
              message: 'Hora (HH:MM) formato 24h:',
              validate: (val) => /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(val) || 'Formato inválido (HH:MM)'
          }]);
          horaRecurrente = hora.val;
      }

      mensajesProgramados.crearProgramacion(msg.texto, selGrupos.grupos, fechaHora, recurrente, horaRecurrente);
      await this.pausa();
  }

  async eliminarProgramacion() {
      const progs = mensajesProgramados.obtenerProgramaciones();
      if (progs.length === 0) {
          log.info('No hay nada para eliminar.');
          await this.pausa();
          return;
      }
      const sel = await inquirer.prompt([{
          type: 'list',
          name: 'id',
          message: 'Seleccione para eliminar:',
          choices: progs.map(p => ({ name: `${p.id} - ${p.mensaje.substring(0, 15)}...`, value: p.id }))
      }]);
      mensajesProgramados.eliminarProgramacion(sel.id);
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
                  { name: '▶️ Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️ Pausar contacto manualmente', value: 'pausar_manual' },
                  { name: '⏱️ Cambiar días de pausa', value: 'dias_pausa' },
                  { name: '🔔 Activar/Desactivar notificaciones', value: 'toggle_notif' },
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
          controlHumano.guardarDatos();
          log.success('Contacto reactivado.');
          await this.pausa();
      } else if (resp.opcion === 'pausar_manual') {
          const num = await inquirer.prompt([{
              type: 'input',
              name: 'val',
              message: 'Número de teléfono (con código de país):'
          }]);
          const nombre = await inquirer.prompt([{
              type: 'input',
              name: 'val',
              message: 'Nombre:'
          }]);
          const motivo = await inquirer.prompt([{
              type: 'input',
              name: 'val',
              message: 'Motivo:'
          }]);

          let id = num.val.includes('@') ? num.val : `${num.val}@c.us`;
          // If user enters just number, append suffix. If they enter ID (e.g. from copy paste), use it.
          // Whatsapp IDs are typically 123456@c.us
          if (!id.includes('@')) id = `${id}@c.us`;

          await controlHumano.pausarContacto(id, nombre.val, motivo.val);
          await this.pausa();
      } else if (resp.opcion === 'dias_pausa') {
          const dias = await inquirer.prompt([{
              type: 'number',
              name: 'val',
              message: 'Días de pausa por defecto:'
          }]);
          controlHumano.setDiasPausa(dias.val);
          await this.pausa();
      } else if (resp.opcion === 'toggle_notif') {
          const confirm = await inquirer.prompt([{
              type: 'confirm',
              name: 'val',
              message: '¿Activar notificaciones instantáneas?'
          }]);
          controlHumano.toggleNotificacion(confirm.val);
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
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '✅ Marcar como contactado', value: 'contactado' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          if (formulariosLeads.leads.length === 0) {
              log.info('No hay leads capturados.');
          } else {
              log.estado(formulariosLeads.leads.map(l => ({
                  Fecha: new Date(l.fechaCaptura).toLocaleString(),
                  Nombre: l.contacto.nombre,
                  Telefono: l.contacto.numero,
                  Form: l.formulario,
                  Estado: l.estado
              })));
          }
          await this.pausa();
      } else if (resp.opcion === 'contactado') {
          const leadsNuevos = formulariosLeads.leads.filter(l => l.estado !== 'contactado');
          if (leadsNuevos.length === 0) {
              log.info('No hay leads pendientes.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([{
              type: 'list',
              name: 'id',
              message: 'Marcar como contactado:',
              choices: leadsNuevos.map(l => ({
                  name: `${new Date(l.fechaCaptura).toLocaleDateString()} - ${l.contacto.nombre}`,
                  value: l.id
              }))
          }]);

          const lead = formulariosLeads.leads.find(l => l.id === sel.id);
          if (lead) {
              lead.estado = 'contactado';
              formulariosLeads.guardarDatos();
              log.success('Lead marcado como contactado.');
          }
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
