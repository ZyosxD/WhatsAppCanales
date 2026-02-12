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
          this.mostrarTablaLeads();
          await this.pausa();
          break;
      case 'control_humano':
          await this.menuControlHumano();
          break;
      case 'ver_stats':
        this.mostrarTablaEstadisticas();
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

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }

  mostrarTablaEstadisticas() {
      const stats = estadisticas.obtenerEstadisticas();
      const table = new Table({
          head: [chalk.cyan('Métrica'), chalk.cyan('Valor')],
          colWidths: [30, 20]
      });

      table.push(
          ['📨 Mensajes Recibidos', stats.mensajesRecibidos],
          ['📤 Mensajes Enviados', stats.mensajesEnviados],
          ['❌ Errores', stats.errores],
          ['🔄 Reenvíos Exitosos', stats.reenviosExitosos],
          ['🚨 Alertas Urgentes', stats.alertasUrgentes || 0],
          ['⚠️ Alertas Importantes', stats.alertasImportantes || 0],
          ['💡 Oportunidades', stats.alertasOportunidad || 0]
      );

      console.log(table.toString());
  }

  mostrarTablaLeads() {
      const leads = formulariosLeads.leads;
      if (leads.length === 0) {
          log.info('No hay leads capturados.');
          return;
      }

      const table = new Table({
          head: [chalk.cyan('Nombre'), chalk.cyan('Formulario'), chalk.cyan('Teléfono'), chalk.cyan('Fecha')],
          colWidths: [20, 20, 15, 25]
      });

      leads.forEach(l => {
          table.push([
              l.contacto.nombre.substring(0, 18),
              l.formulario,
              l.contacto.numero,
              new Date(l.fechaCaptura).toLocaleString()
          ]);
      });

      console.log(table.toString());
  }
}

export default new Menu();
