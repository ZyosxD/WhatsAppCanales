import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
import reportes from './reportes.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import mensajesProgramados from './mensajesProgramados.js';
import fs from 'fs';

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
                  { name: '⏱️ Cambiar días de pausa', value: 'cambiar_dias' },
                  { name: `🔔 ${controlHumano.config.notificarInstantaneo ? 'Desactivar' : 'Activar'} notificación`, value: 'toggle_notificacion' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          const paused = Object.values(controlHumano.contactosEnPausa);
          if(paused.length === 0) {
              log.info("No hay contactos en pausa.");
          } else {
              log.estado(paused);
          }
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
          const sel = await inquirer.prompt([
              { type: 'input', name: 'numero', message: 'Ingrese número con código de país (ej. 13851234567):' },
              { type: 'input', name: 'nombre', message: 'Nombre del contacto:' },
              { type: 'input', name: 'motivo', message: 'Motivo de pausa:' },
              { type: 'input', name: 'dias', message: 'Días de pausa:', default: '7' }
          ]);
          await controlHumano.pausarContacto(`${sel.numero}@c.us`, sel.nombre, sel.motivo, parseInt(sel.dias));
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const sel = await inquirer.prompt([
              { type: 'input', name: 'dias', message: 'Días de pausa predeterminado:', default: String(controlHumano.config.diasPausaDefault) }
          ]);
          controlHumano.config.diasPausaDefault = parseInt(sel.dias);
          controlHumano.guardarDatos();
          log.success(`Días de pausa actualizado a ${sel.dias}`);
          await this.pausa();
      } else if (resp.opcion === 'toggle_notificacion') {
          controlHumano.config.notificarInstantaneo = !controlHumano.config.notificarInstantaneo;
          controlHumano.guardarDatos();
          log.success(`Notificaciones instantáneas ${controlHumano.config.notificarInstantaneo ? 'activadas' : 'desactivadas'}`);
          await this.pausa();
      }
  }

  async menuMensajesProgramados() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Mensajes Programados:',
              choices: [
                  { name: '📋 Listar mensajes programados', value: 'listar' },
                  { name: '➕ Agregar mensaje programado', value: 'agregar' },
                  { name: '❌ Eliminar mensaje programado', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'listar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.info("No hay mensajes programados.");
          } else {
              log.estado(mensajesProgramados.programaciones);
          }
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          const spinner = ora('Cargando grupos...').start();
          const grupos = await whatsappClient.obtenerGrupos();
          spinner.stop();

          const info = await inquirer.prompt([
              { type: 'input', name: 'mensaje', message: 'Escribe el mensaje a programar:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es un mensaje recurrente (diario)?', default: false },
          ]);

          let horario;
          if (info.recurrente) {
               horario = await inquirer.prompt([
                   { type: 'input', name: 'horaRecurrente', message: 'Hora de envío diaria (HH:mm, ej. 09:30):' }
               ]);
          } else {
               horario = await inquirer.prompt([
                   { type: 'input', name: 'fechaHora', message: 'Fecha y hora (YYYY-MM-DDTHH:mm:ss, ej. 2026-10-31T09:30:00):' }
               ]);
          }

          const selGrupos = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'grupos',
                  message: 'Seleccione los grupos destino:',
                  choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
              }
          ]);

          const prog = {
              id: `prog_${Date.now()}`,
              mensaje: info.mensaje,
              destinos: selGrupos.grupos,
              recurrente: info.recurrente,
              activo: true
          };

          if (info.recurrente) {
              prog.horaRecurrente = horario.horaRecurrente;
          } else {
              prog.fechaHora = horario.fechaHora;
          }

          await mensajesProgramados.agregarProgramacion(prog);
          log.success('Mensaje programado con éxito.');
          await this.pausa();

      } else if (resp.opcion === 'eliminar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.info("No hay mensajes programados para eliminar.");
              await this.pausa();
              return;
          }

          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione el mensaje a eliminar:',
                  choices: mensajesProgramados.programaciones.map(p => ({
                      name: p.recurrente ? `[DIARIO] ${p.horaRecurrente} - ${p.mensaje.substring(0,20)}...` : `[ÚNICO] ${p.fechaHora} - ${p.mensaje.substring(0,20)}...`,
                      value: p.id
                  }))
              }
          ]);

          await mensajesProgramados.eliminarProgramacion(sel.id);
          log.success('Mensaje programado eliminado.');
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
                  { name: '✅ Marcar como contactado', value: 'marcar' },
                  { name: '📤 Exportar leads', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          if (formulariosLeads.leads.length === 0) {
              log.info("No hay leads capturados.");
          } else {
              const leadsSummary = formulariosLeads.leads.map(l => ({
                  formulario: l.formulario,
                  nombre: l.contacto.nombre,
                  numero: l.contacto.numero,
                  estado: l.estado,
                  fecha: new Date(l.fechaCaptura).toLocaleString()
              }));
              log.estado(leadsSummary);
          }
          await this.pausa();
      } else if (resp.opcion === 'marcar') {
          const nuevosLeads = formulariosLeads.leads.filter(l => l.estado === 'nuevo');
          if (nuevosLeads.length === 0) {
              log.info("No hay leads nuevos.");
              await this.pausa();
              return;
          }

          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione el lead contactado:',
                  choices: nuevosLeads.map(l => ({ name: `${l.contacto.nombre} (${l.formulario})`, value: l.id }))
              }
          ]);

          const lead = formulariosLeads.leads.find(l => l.id === sel.id);
          if(lead) {
              lead.estado = 'contactado';
              formulariosLeads.guardarDatos();
              log.success('Lead marcado como contactado.');
          }
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          try {
              const data = JSON.stringify(formulariosLeads.leads, null, 2);
              fs.writeFileSync('data/leads_export.json', data);
              log.success('Leads exportados a data/leads_export.json');
          } catch(e) {
              log.error('Error exportando leads', e);
          }
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
