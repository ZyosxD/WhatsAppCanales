import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import reenvioManager from './reenvio.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';

class MenuInteractiva {
  async mostrarMenuPrincipal() {
    console.clear();
    log.banner();

    const configReenvio = reenvioManager.config;
    const estadoReenvio = configReenvio.activo ? chalk.green('▶️  ACTIVO') : chalk.red('⏸️  DETENIDO');

    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Seleccione una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: `📺 Configurar Canal Origen ${configReenvio.canalOrigenNombre ? '('+configReenvio.canalOrigenNombre+')' : ''}`, value: 'config_origen' },
          { name: `👥 Configurar Grupos Destino (${configReenvio.gruposDestino.length} seleccionados)`, value: 'config_destino' },
          { name: `${estadoReenvio} (Cambiar estado)`, value: 'toggle_reenvio' },

          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '🎛️  Control humano / Pausas', value: 'menu_control' },
          { name: '📝 Formularios / Leads', value: 'menu_forms' },

          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📊 Ver estadísticas', value: 'ver_stats' },

          new inquirer.Separator(''),
          { name: '❌ Salir', value: 'salir' },
        ],
        pageSize: 15
      }
    ]);

    switch (opcion) {
      case 'config_origen':
        await this.configurarCanalOrigen();
        break;
      case 'config_destino':
        await this.configurarGruposDestino();
        break;
      case 'toggle_reenvio':
        const nuevoEstado = reenvioManager.toggleActivo();
        log.success(`Reenvío ${nuevoEstado ? 'activado' : 'detenido'} correctamente`);
        await this.pausa();
        break;
      case 'menu_control':
        await this.menuControlHumano();
        break;
      case 'menu_forms':
        await this.menuFormularios();
        break;
      case 'ver_stats':
        this.mostrarEstadisticas();
        await this.pausa();
        break;
      case 'salir':
        console.clear();
        log.info('Menú cerrado. El bot sigue ejecutándose en segundo plano.');
        log.info('Presiona Ctrl+C para detener completamente.');
        return;
    }

    // Loop back
    await this.mostrarMenuPrincipal();
  }

  async configurarCanalOrigen() {
    log.info('Obteniendo canales...');
    const canales = await whatsappClient.obtenerCanales();

    if (canales.length === 0) {
      log.warn('No se encontraron canales (newsletters).');
      await this.pausa();
      return;
    }

    const { seleccion } = await inquirer.prompt([{
      type: 'list',
      name: 'seleccion',
      message: 'Seleccione el canal de origen:',
      choices: canales.map(c => ({ name: c.name, value: c }))
    }]);

    reenvioManager.config.canalOrigenId = seleccion.id._serialized;
    reenvioManager.config.canalOrigenNombre = seleccion.name;
    reenvioManager.guardarConfiguracion();
    log.success(`Canal origen configurado: ${seleccion.name}`);
    await this.pausa();
  }

  async configurarGruposDestino() {
    log.info('Obteniendo grupos donde puedes escribir...');
    const grupos = await whatsappClient.obtenerGrupos();
    const gruposValidos = grupos.filter(g => g.puedoEscribir);

    if (gruposValidos.length === 0) {
      log.warn('No se encontraron grupos disponibles.');
      await this.pausa();
      return;
    }

    const { seleccionados } = await inquirer.prompt([{
      type: 'checkbox',
      name: 'seleccionados',
      message: 'Seleccione los grupos destino (Espacio para seleccionar, Enter para confirmar):',
      choices: gruposValidos.map(g => ({
        name: `${g.nombre} (${g.participantes} part.)`,
        value: { id: g.id, nombre: g.nombre },
        checked: reenvioManager.config.gruposDestino.some(d => d.id === g.id)
      })),
      pageSize: 15
    }]);

    reenvioManager.config.gruposDestino = seleccionados;
    reenvioManager.guardarConfiguracion();
    log.success(`${seleccionados.length} grupos destino configurados.`);
    await this.pausa();
  }

  async menuControlHumano() {
    console.clear();
    const { opcion } = await inquirer.prompt([{
      type: 'list',
      name: 'opcion',
      message: '─── CONTROL HUMANO ───',
      choices: [
        { name: '📋 Ver contactos en pausa', value: 'ver' },
        { name: '▶️  Reactivar contacto', value: 'reactivar' },
        { name: '⬅️  Volver', value: 'volver' }
      ]
    }]);

    if (opcion === 'ver') {
      const contactos = controlHumano.listarContactosEnPausa();
      if (contactos.length === 0) {
        log.info('No hay contactos en pausa actualmente.');
      } else {
        contactos.forEach(c => {
          console.log(`- ${c.nombre} (${c.telefono}): Pausado hasta ${new Date(c.hasta).toLocaleDateString()} - Motivo: ${c.motivo}`);
        });
      }
      await this.pausa();
      return this.menuControlHumano();
    } else if (opcion === 'reactivar') {
      const contactos = controlHumano.listarContactosEnPausa();
      if (contactos.length === 0) {
        log.info('No hay contactos para reactivar.');
        await this.pausa();
      } else {
        const { seleccion } = await inquirer.prompt([{
          type: 'list',
          name: 'seleccion',
          message: 'Seleccione contacto a reactivar:',
          choices: contactos.map(c => ({ name: `${c.nombre} (${c.telefono})`, value: c.oderId }))
        }]);
        await controlHumano.reactivarContacto(seleccion);
        await this.pausa();
      }
      return this.menuControlHumano();
    }
  }

  async menuFormularios() {
    console.clear();
    const { opcion } = await inquirer.prompt([{
      type: 'list',
      name: 'opcion',
      message: '─── FORMULARIOS Y LEADS ───',
      choices: [
        { name: '📋 Ver leads capturados', value: 'ver' },
        { name: '⬅️  Volver', value: 'volver' }
      ]
    }]);

    if (opcion === 'ver') {
      const leads = formulariosLeads.leads;
      if (leads.length === 0) {
        log.info('No hay leads capturados.');
      } else {
        leads.forEach(l => {
          console.log(`\nLead: ${l.contacto.nombre} (${l.contacto.numero}) - Form: ${l.formulario}`);
          console.log(JSON.stringify(l.datos, null, 2));
        });
      }
      await this.pausa();
      return this.menuFormularios();
    }
  }

  mostrarEstadisticas() {
    const stats = estadisticas.obtenerResumen();
    log.separador('ESTADÍSTICAS');
    console.log(`Mensajes Recibidos: ${stats.mensajesRecibidos}`);
    console.log(`Mensajes Enviados: ${stats.mensajesEnviados}`);
    console.log(`Reenvíos Exitosos: ${stats.reenviosExitosos}`);
    console.log(`Errores: ${stats.errores}`);
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new MenuInteractiva();
