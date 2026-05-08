import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import Table from 'cli-table3';
import log from '../utils/logger.js';
import reenvioManager from './reenvio.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import controlHumano from './controlHumano.js';

class Menu {
  async mostrarMenuPrincipal() {
    let continuar = true;
    while (continuar) {
      console.clear();
      log.banner();

      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Selecciona una opción:',
          choices: [
            new inquirer.Separator('─── REENVÍO DE CANALES ───'),
            { name: '📺 Seleccionar canal origen', value: 'origen' },
            { name: '👥 Seleccionar grupos destino', value: 'destino' },
            { name: `▶️  ${reenvioManager.config.activo ? 'Detener' : 'Iniciar'} reenvío`, value: 'toggle' },
            new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
            { name: '🎛️  Control humano / Pausas', value: 'control' },
            new inquirer.Separator('─── INFORMACIÓN ───'),
            { name: '📱 Ver todos los grupos', value: 'grupos' },
            { name: '📊 Ver estadísticas', value: 'stats' },
            new inquirer.Separator(),
            { name: '❌ Salir', value: 'salir' }
          ],
          pageSize: 20
        }
      ]);

      continuar = await this.ejecutarOpcion(opcion);

      if (continuar) {
          const { enter } = await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presiona Enter para continuar...' }]);
      }
    }
    console.clear();
  }

  async ejecutarOpcion(opcion) {
    const spinner = ora();

    switch (opcion) {
      case 'origen':
        await this.seleccionarOrigen(spinner);
        break;
      case 'destino':
        await this.seleccionarDestinos(spinner);
        break;
      case 'toggle':
        reenvioManager.config.activo = !reenvioManager.config.activo;
        reenvioManager.guardarConfiguracion();
        log.success(`Reenvío ${reenvioManager.config.activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
        break;
      case 'control':
        await this.menuControlHumano();
        break;
      case 'grupos':
        this.mostrarGrupos();
        break;
      case 'stats':
        this.mostrarEstadisticas();
        break;
      case 'salir':
        log.info('Cerrando menú...');
        return false;
    }
    return true;
  }

  async seleccionarOrigen(spinner) {
    if (whatsappClient.canales.length === 0) {
      log.warn('No se encontraron canales. ¿Estás suscrito a alguno?');
      return;
    }

    const { canal } = await inquirer.prompt([
      {
        type: 'list',
        name: 'canal',
        message: 'Selecciona el canal origen:',
        choices: whatsappClient.canales.map(c => ({
          name: c.nombre,
          value: c
        }))
      }
    ]);

    reenvioManager.config.canalOrigenId = canal.id;
    reenvioManager.config.canalOrigenNombre = canal.nombre;
    reenvioManager.guardarConfiguracion();
    log.success(`Canal origen configurado: ${canal.nombre}`);
  }

  async seleccionarDestinos(spinner) {
    const gruposPermitidos = whatsappClient.grupos.filter(g => g.puedoEscribir);

    if (gruposPermitidos.length === 0) {
      log.warn('No se encontraron grupos donde el bot pueda escribir.');
      return;
    }

    const { seleccionados } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'seleccionados',
        message: 'Selecciona los grupos destino:',
        choices: gruposPermitidos.map(g => ({
          name: `${g.nombre} (${g.participantes} usuarios)`,
          value: { id: g.id, nombre: g.nombre },
          checked: reenvioManager.config.gruposDestino.some(d => d.id === g.id)
        })),
        pageSize: 15
      }
    ]);

    reenvioManager.config.gruposDestino = seleccionados;
    reenvioManager.guardarConfiguracion();
    log.success(`Configurados ${seleccionados.length} grupos destino.`);
  }

  async menuControlHumano() {
      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Control Humano:',
          choices: [
            { name: '📋 Ver contactos en pausa', value: 'ver' },
            { name: '▶️  Reactivar contacto', value: 'reactivar' },
            { name: '⏱️  Cambiar días de pausa', value: 'dias' },
            { name: 'Volver', value: 'volver' }
          ]
        }
      ]);

      if (opcion === 'ver') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length === 0) {
              log.info('No hay contactos en pausa actualmente.');
          } else {
              const table = new Table({ head: ['Nombre', 'ID', 'Motivo', 'Hasta'] });
              pausas.forEach(p => {
                  table.push([p.nombre, p.id.split('@')[0], p.motivo, new Date(p.hasta).toLocaleDateString()]);
              });
              console.log(table.toString());
          }
      } else if (opcion === 'reactivar') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length === 0) {
              log.info('No hay contactos en pausa para reactivar.');
          } else {
              const { reactivarId } = await inquirer.prompt([
                  {
                      type: 'list',
                      name: 'reactivarId',
                      message: 'Selecciona contacto a reactivar:',
                      choices: pausas.map(p => ({ name: p.nombre, value: p.id }))
                  }
              ]);
              if (controlHumano.reactivarContacto(reactivarId)) {
                  log.success('Contacto reactivado.');
              }
          }
      } else if (opcion === 'dias') {
          const { dias } = await inquirer.prompt([
              { type: 'number', name: 'dias', message: 'Días de pausa automáticos:', default: controlHumano.config.diasPausaDefault }
          ]);
          controlHumano.setDiasPausa(dias);
          log.success(`Días de pausa por defecto actualizados a ${dias}`);
      }
  }

  mostrarGrupos() {
    const table = new Table({
      head: ['Nombre', 'Participantes', 'Permiso Escritura']
    });

    whatsappClient.grupos.forEach(g => {
      table.push([
        g.nombre.substring(0, 30),
        g.participantes,
        g.puedoEscribir ? chalk.green('Sí') : chalk.red('No')
      ]);
    });

    console.log(table.toString());
    console.log(`\nTotal: ${whatsappClient.grupos.length} grupos (${whatsappClient.grupos.filter(g => g.puedoEscribir).length} permitidos)`);
  }

  mostrarEstadisticas() {
    const stats = estadisticas.datos;
    const table = new Table({
      head: ['Métrica', 'Valor']
    });

    table.push(
      ['Mensajes Recibidos', stats.mensajesRecibidos],
      ['Mensajes Enviados', stats.mensajesEnviados],
      ['Reenvíos Exitosos', stats.reenviosExitosos],
      ['Errores', stats.errores],
      ['Sesión Iniciada', new Date(stats.sesionInicio).toLocaleString()]
    );

    console.log(table.toString());
  }
}

export default new Menu();