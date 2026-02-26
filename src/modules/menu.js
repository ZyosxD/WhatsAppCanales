import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
import reportes from './reportes.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import mensajesProgramados from './mensajesProgramados.js';
import respuestasAutomaticas from './respuestasAutomaticas.js';
import alertasAdmin from './alertasAdmin.js';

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
          { name: '🔔 Alertas al admin', value: 'alertas_admin' },
          { name: '📝 Leads capturados', value: 'ver_leads' },
          { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
          { name: `🤖 Respuestas automáticas [${respuestasAutomaticas.config.activo ? 'ON' : 'OFF'}]`, value: 'respuestas_auto' },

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
      case 'alertas_admin':
        // Simple toggle or info
        log.info('Las alertas al admin están activas por defecto para palabras urgentes.');
        await this.pausa();
        break;
      case 'ver_leads':
          await this.verLeads();
          break;
      case 'control_humano':
          await this.menuControlHumano();
          break;
      case 'respuestas_auto':
          respuestasAutomaticas.config.activo = !respuestasAutomaticas.config.activo;
          respuestasAutomaticas.guardarConfiguracion();
          log.success(`Respuestas automáticas: ${respuestasAutomaticas.config.activo ? 'ACTIVADAS' : 'DESACTIVADAS'}`);
          await this.pausa();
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

  async menuMensajesProgramados() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Mensajes Programados:',
              choices: [
                  { name: '📋 Listar programaciones', value: 'listar' },
                  { name: '➕ Agregar programación', value: 'agregar' },
                  { name: '🗑️  Eliminar programación', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'listar') {
          const lista = mensajesProgramados.listarProgramaciones();
          if (lista.length === 0) {
              log.info('No hay mensajes programados.');
          } else {
              const t = new Table({ head: ['ID', 'Mensaje', 'Destinos', 'Cuándo', 'Recurrente'] });
              lista.forEach(p => {
                  t.push([
                      p.id,
                      p.mensaje.substring(0, 20) + '...',
                      p.destinos.length,
                      p.recurrente ? p.horaRecurrente : p.fechaHora,
                      p.recurrente ? 'Sí' : 'No'
                  ]);
              });
              console.log(t.toString());
          }
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          await this.agregarMensajeProgramado();
      } else if (resp.opcion === 'eliminar') {
          await this.eliminarMensajeProgramado();
      }
  }

  async agregarMensajeProgramado() {
      const spinner = ora('Cargando grupos...').start();
      const grupos = await whatsappClient.obtenerGrupos();
      spinner.stop();

      const answers = await inquirer.prompt([
          { type: 'input', name: 'mensaje', message: 'Mensaje a enviar:' },
          {
              type: 'checkbox',
              name: 'destinos',
              message: 'Seleccione grupos destino:',
              choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
          },
          { type: 'confirm', name: 'recurrente', message: '¿Es recurrente (diario)?' }
      ]);

      let fechaHora = null;
      let horaRecurrente = null;

      if (answers.recurrente) {
          const time = await inquirer.prompt([
              { type: 'input', name: 'hora', message: 'Hora (HH:mm, formato 24h):', validate: v => /^([01]\d|2[0-3]):([0-5]\d)$/.test(v) ? true : 'Formato inválido' }
          ]);
          horaRecurrente = time.hora;
      } else {
           const date = await inquirer.prompt([
              { type: 'input', name: 'fecha', message: 'Fecha y Hora (YYYY-MM-DD HH:mm):' }
          ]);
          fechaHora = new Date(date.fecha).toISOString(); // Simple conversion
      }

      mensajesProgramados.agregarProgramacion({
          mensaje: answers.mensaje,
          destinos: answers.destinos,
          recurrente: answers.recurrente,
          horaRecurrente,
          fechaHora
      });
      await this.pausa();
  }

  async eliminarMensajeProgramado() {
      const lista = mensajesProgramados.listarProgramaciones();
      if (lista.length === 0) {
          log.info('No hay nada que eliminar.');
          await this.pausa();
          return;
      }

      const sel = await inquirer.prompt([
          {
              type: 'list',
              name: 'id',
              message: 'Seleccione para eliminar:',
              choices: lista.map(p => ({ name: `${p.mensaje.substring(0, 20)}... (${p.id})`, value: p.id }))
          }
      ]);

      mensajesProgramados.eliminarProgramacion(sel.id);
      await this.pausa();
  }

  async verLeads() {
      const leads = formulariosLeads.leads;
      if (leads.length === 0) {
          log.info('No hay leads capturados.');
      } else {
          const t = new Table({ head: ['Nombre', 'Formulario', 'Fecha', 'Teléfono'] });
          leads.forEach(l => {
              t.push([
                  l.contacto.nombre,
                  l.formulario,
                  new Date(l.fechaCaptura).toLocaleDateString(),
                  l.contacto.numero
              ]);
          });
          console.log(t.toString());
      }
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
                  { name: '🔔 Configurar notificaciones', value: 'config_notif' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          const paused = controlHumano.listarContactosEnPausa();
          if (paused.length === 0) {
               log.info('No hay contactos en pausa.');
          } else {
              const t = new Table({ head: ['Nombre', 'Teléfono', 'Hasta', 'Motivo'] });
              paused.forEach(c => {
                  t.push([
                      c.nombre,
                      c.id.replace('@c.us',''),
                      new Date(c.hasta).toLocaleDateString(),
                      c.motivo
                  ]);
              });
              console.log(t.toString());
          }
          await this.pausa();
      } else if (resp.opcion === 'reactivar') {
          const paused = controlHumano.listarContactosEnPausa();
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
          const input = await inquirer.prompt([
              { type: 'input', name: 'numero', message: 'Número (sin +):' },
              { type: 'input', name: 'nombre', message: 'Nombre:' },
              { type: 'input', name: 'motivo', message: 'Motivo:' }
          ]);
          await controlHumano.pausarContacto(`${input.numero}@c.us`, input.nombre, input.motivo);
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const input = await inquirer.prompt([
              { type: 'input', name: 'dias', message: 'Días de pausa por defecto:', validate: v => !isNaN(v) ? true : 'Debe ser número' }
          ]);
          controlHumano.setDiasPausa(input.dias);
          await this.pausa();
      } else if (resp.opcion === 'config_notif') {
          const input = await inquirer.prompt([
              { type: 'confirm', name: 'active', message: '¿Activar notificaciones instantáneas?' }
          ]);
          controlHumano.setNotificacionInstantanea(input.active);
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
