import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs';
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
      }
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
          const params = await inquirer.prompt([
              { type: 'input', name: 'mensaje', message: 'Mensaje:' },
              { type: 'confirm', name: 'recurrente', message: '¿Es recurrente (diario)?', default: true },
          ]);
          let horaRecurrente, fechaHora;
          if (params.recurrente) {
              const h = await inquirer.prompt([{ type: 'input', name: 'hora', message: 'Hora (HH:MM):' }]);
              horaRecurrente = h.hora;
          } else {
              const d = await inquirer.prompt([{ type: 'input', name: 'fecha', message: 'Fecha/Hora (YYYY-MM-DDTHH:MM):' }]);
              fechaHora = new Date(d.fecha).toISOString();
          }

          const spinner = ora('Cargando grupos...').start();
          const grupos = await whatsappClient.obtenerGrupos();
          spinner.stop();

          if (grupos.length === 0) {
            log.warn('No se encontraron grupos para destino.');
            await this.pausa();
            return;
          }
          const respDest = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'destinos',
                  message: 'Seleccione destinos:',
                  choices: grupos.map(g => ({ name: g.nombre, value: g.id }))
              }
          ]);

          mensajesProgramados.agregarProgramacion({
              id: `prog_${Date.now()}`,
              mensaje: params.mensaje,
              destinos: respDest.destinos,
              fechaHora,
              recurrente: params.recurrente,
              horaRecurrente,
              activo: true,
              enviado: false
          });
          log.success('Mensaje programado agregado.');
          await this.pausa();
      } else if (resp.opcion === 'eliminar') {
          const list = mensajesProgramados.programaciones;
          if (list.length === 0) {
              log.info('No hay mensajes programados.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione programación a eliminar:',
                  choices: list.map(p => ({ name: `${p.recurrente ? 'Recurrente' : 'Una vez'} - ${p.mensaje.substring(0, 20)}...`, value: p.id }))
              }
          ]);
          mensajesProgramados.eliminarProgramacion(sel.id);
          log.success('Programación eliminada.');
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
                  { name: '📤 Exportar leads (JSON)', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          const exportPath = 'data/leads_export.json';
          try {
              fs.writeFileSync(exportPath, JSON.stringify(formulariosLeads.leads, null, 2));
              log.success(`Leads exportados a ${exportPath}`);
          } catch (e) {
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
