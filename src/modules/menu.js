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
      const spinner = ora('Cargando canales...').start();
      const canales = await whatsappClient.obtenerCanales();
      spinner.stop();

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
      const spinner = ora('Cargando grupos...').start();
      const grupos = await whatsappClient.obtenerGrupos();
      spinner.stop();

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
                  { name: '⏸️ Pausar contacto manualmente', value: 'pausar' },
                  { name: `⏱️ Cambiar días de pausa (${controlHumano.config.diasPausaDefault})`, value: 'cambiar_dias' },
                  { name: `🔔 Activar/Desactivar notificación (${controlHumano.config.notificarInstantaneo ? 'ON' : 'OFF'})`, value: 'toggle_noti' },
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
      } else if (resp.opcion === 'pausar') {
          const data = await inquirer.prompt([
              { type: 'input', name: 'from', message: 'ID del contacto (ej. 1234567890@c.us):' },
              { type: 'input', name: 'nombre', message: 'Nombre del contacto:' },
              { type: 'input', name: 'motivo', message: 'Motivo de pausa:' }
          ]);
          await controlHumano.pausarContacto(data.from, data.nombre, data.motivo);
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const data = await inquirer.prompt([
              { type: 'number', name: 'dias', message: 'Días de pausa:' }
          ]);
          if (data.dias > 0) {
              controlHumano.config.diasPausaDefault = data.dias;
              controlHumano.guardarDatos();
              log.success('Días de pausa actualizados.');
          }
          await this.pausa();
      } else if (resp.opcion === 'toggle_noti') {
          controlHumano.config.notificarInstantaneo = !controlHumano.config.notificarInstantaneo;
          controlHumano.guardarDatos();
          log.success(`Notificaciones instantáneas ${controlHumano.config.notificarInstantaneo ? 'ACTIVADAS' : 'DESACTIVADAS'}`);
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
                  { name: '📋 Listar mensajes', value: 'listar' },
                  { name: '➕ Agregar mensaje', value: 'agregar' },
                  { name: '❌ Eliminar mensaje', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'listar') {
          log.estado(mensajesProgramados.programaciones);
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          const grupos = await whatsappClient.obtenerGrupos();
          if (grupos.length === 0) {
              log.warn('No se encontraron grupos para destino.');
              await this.pausa();
              return;
          }

          const msgData = await inquirer.prompt([
              { type: 'input', name: 'mensaje', message: 'Texto del mensaje:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es un mensaje recurrente (diario)?', default: false },
          ]);

          if (msgData.recurrente) {
              const recData = await inquirer.prompt([
                  { type: 'input', name: 'horaRecurrente', message: 'Hora de envío diaria (HH:mm, ej. 09:30):' }
              ]);
              msgData.horaRecurrente = recData.horaRecurrente;
          } else {
              const dtData = await inquirer.prompt([
                  { type: 'input', name: 'fechaHora', message: 'Fecha y hora exacta (YYYY-MM-DDTHH:mm:ss, ej. 2025-02-10T09:00:00):' }
              ]);
              msgData.fechaHora = dtData.fechaHora;
          }

          const destData = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'destinos',
                  message: 'Seleccione los grupos destino:',
                  choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
              }
          ]);

          const nuevoProg = {
              id: `prog_${Date.now()}`,
              mensaje: msgData.mensaje,
              destinos: destData.destinos,
              recurrente: msgData.recurrente,
              horaRecurrente: msgData.horaRecurrente,
              fechaHora: msgData.fechaHora,
              activo: true,
              enviado: false
          };

          await mensajesProgramados.agregarProgramacion(nuevoProg);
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
                  choices: mensajesProgramados.programaciones.map(p => ({ name: `${p.id} - ${p.mensaje.substring(0,20)}`, value: p.id }))
              }
          ]);
          await mensajesProgramados.eliminarProgramacion(sel.id);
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
                  { name: '📋 Ver todos los leads', value: 'ver' },
                  { name: '✅ Marcar como contactado', value: 'contactado' },
                  { name: '📤 Exportar leads', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'contactado') {
          const nuevos = formulariosLeads.leads.filter(l => l.estado !== 'contactado');
          if (nuevos.length === 0) {
              log.info('No hay leads pendientes.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione lead a marcar como contactado:',
                  choices: nuevos.map(l => ({ name: `${l.contacto.nombre} (${l.contacto.numero})`, value: l.id }))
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
          const dataToExport = JSON.stringify(formulariosLeads.leads, null, 2);
          const filepath = `data/leads_export_${Date.now()}.json`;
          fs.writeFileSync(filepath, dataToExport);
          log.success(`Leads exportados a ${filepath}`);
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
