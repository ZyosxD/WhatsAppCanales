import inquirer from 'inquirer';
import ora from 'ora';
import { log } from '../utils/logger.js';
import { reenvioManager } from './reenvio.js';
import { mensajesProgramados } from './mensajesProgramados.js';
import { formulariosLeads } from './formulariosLeads.js';
import { controlHumano } from './controlHumano.js';
import { estadisticas } from './estadisticas.js';
import { whatsappClient } from './whatsappClient.js';
import chalk from 'chalk';

class MenuCLI {
  constructor() {
    this.spinner = ora('Cargando...');
  }

  async mostrarMenuPrincipal() {
    console.clear();
    log.banner();

    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Selecciona una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Configurar canal y grupos destino', value: 'configReenvio' },
          { name: '▶️  Ver estado de reenvío', value: 'estadoReenvio' },
          { name: reenvioManager.config.activo ? '⏸️  Detener reenvío' : '▶️  Iniciar reenvío', value: 'toggleReenvio' },
          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '📅 Mensajes programados', value: 'mensajesProgramados' },
          { name: '📝 Formularios / Leads', value: 'formularios' },
          { name: '🎛️  Control humano / Pausas', value: 'controlHumano' },
          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📊 Ver estadísticas', value: 'estadisticas' },
          { name: '❌ Salir', value: 'salir' }
        ]
      }
    ]);

    switch (opcion) {
      case 'configReenvio':
        await this.menuConfigurarReenvio();
        break;
      case 'estadoReenvio':
        this.mostrarEstadoReenvio();
        break;
      case 'toggleReenvio':
        const activo = reenvioManager.alternarEstado();
        log.success(`Reenvío automático ${activo ? 'ACTIVADO' : 'DESACTIVADO'}.`);
        await this.esperarEnter();
        this.mostrarMenuPrincipal();
        break;
      case 'mensajesProgramados':
        await this.menuMensajesProgramados();
        break;
      case 'formularios':
        await this.menuFormularios();
        break;
      case 'controlHumano':
        await this.menuControlHumano();
        break;
      case 'estadisticas':
        this.mostrarEstadisticas();
        break;
      case 'salir':
        await whatsappClient.cerrar();
        process.exit(0);
    }
  }

  async menuConfigurarReenvio() {
    this.spinner.start('Cargando canales y grupos...');
    const canales = await whatsappClient.obtenerCanales();
    const grupos = await whatsappClient.obtenerGrupos();
    this.spinner.stop();

    if (canales.length === 0) {
      log.warn('No se encontraron canales. Asegúrate de estar suscrito a al menos uno.');
      await this.esperarEnter();
      return this.mostrarMenuPrincipal();
    }

    const { canalId } = await inquirer.prompt([
      {
        type: 'list',
        name: 'canalId',
        message: 'Selecciona el canal origen:',
        choices: canales.map(c => ({ name: c.nombre, value: c.id }))
      }
    ]);

    const canalSeleccionado = canales.find(c => c.id === canalId);
    reenvioManager.establecerCanalOrigen(canalId, canalSeleccionado.nombre);

    const gruposDisponibles = grupos.filter(g => g.puedoEscribir);
    if (gruposDisponibles.length === 0) {
      log.warn('No hay grupos en los que puedas escribir.');
      await this.esperarEnter();
      return this.mostrarMenuPrincipal();
    }

    const { gruposIds } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'gruposIds',
        message: 'Selecciona los grupos destino:',
        choices: gruposDisponibles.map(g => ({ name: `${g.nombre} (${g.participantes} usuarios)`, value: g.id }))
      }
    ]);

    const gruposSeleccionados = gruposDisponibles.filter(g => gruposIds.includes(g.id));
    reenvioManager.establecerGruposDestino(gruposSeleccionados);

    await this.esperarEnter();
    this.mostrarMenuPrincipal();
  }

  mostrarEstadoReenvio() {
    log.separador('ESTADO REENVÍO');
    log.estado({
      'Estado General': reenvioManager.config.activo ? chalk.green('Activo') : chalk.red('Inactivo'),
      'Canal Origen': reenvioManager.config.canalOrigenNombre || 'No configurado',
      'Grupos Destino': `${reenvioManager.config.gruposDestino.length} grupos`,
      'Cola de Mensajes': `${reenvioManager.colaMensajes.length} pendientes`,
      'Procesando': reenvioManager.procesandoCola ? 'Sí' : 'No'
    });
    this.esperarEnter().then(() => this.mostrarMenuPrincipal());
  }

  async menuMensajesProgramados() {
    const { opcion } = await inquirer.prompt([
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

    switch(opcion) {
      case 'listar':
        log.separador('MENSAJES PROGRAMADOS');
        if (mensajesProgramados.programaciones.length === 0) {
          log.info('No hay mensajes programados.');
        } else {
          mensajesProgramados.programaciones.forEach(p => {
            console.log(chalk.cyan(`ID: ${p.id}`));
            console.log(`Mensaje: ${p.mensaje.substring(0, 50)}...`);
            console.log(`Destinos: ${p.destinos.length} grupos`);
            if (p.recurrente) {
              console.log(`Recurrente diario a las: ${p.horaRecurrente}`);
            } else {
              console.log(`Fecha: ${new Date(p.fechaHora).toLocaleString()}`);
            }
            console.log(`Activo: ${p.activo ? 'Sí' : 'No'}`);
            console.log('---');
          });
        }
        await this.esperarEnter();
        this.menuMensajesProgramados();
        break;
      case 'agregar':
        this.spinner.start('Cargando grupos...');
        const grupos = await whatsappClient.obtenerGrupos();
        this.spinner.stop();

        const gDisponibles = grupos.filter(g => g.puedoEscribir);

        const res = await inquirer.prompt([
          { type: 'input', name: 'mensaje', message: 'Escribe el mensaje a programar:' },
          { type: 'checkbox', name: 'destinos', message: 'Selecciona destinos:', choices: gDisponibles.map(g => ({name: g.nombre, value: g.id})) },
          { type: 'confirm', name: 'recurrente', message: '¿Es un mensaje recurrente diario?' }
        ]);

        let id = `prog_${Date.now()}`;
        let progConfig = { id, mensaje: res.mensaje, destinos: res.destinos, activo: true, recurrente: res.recurrente };

        if (res.recurrente) {
          const tRes = await inquirer.prompt([
            { type: 'input', name: 'hora', message: 'Hora de envío diario (HH:MM formato 24h, ej. 09:30):', validate: (i) => /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(i) || 'Formato inválido. Use HH:MM' }
          ]);
          progConfig.horaRecurrente = tRes.hora;
        } else {
          const tRes = await inquirer.prompt([
            { type: 'input', name: 'fecha', message: 'Fecha/Hora (YYYY-MM-DD HH:MM):', validate: (i) => !isNaN(Date.parse(i)) || 'Fecha inválida. Use YYYY-MM-DD HH:MM' }
          ]);
          progConfig.fechaHora = new Date(tRes.fecha).toISOString();
        }

        mensajesProgramados.agregarProgramacion(progConfig);
        log.success('Mensaje programado con éxito.');
        await this.esperarEnter();
        this.menuMensajesProgramados();
        break;
      case 'eliminar':
        const progs = mensajesProgramados.programaciones;
        if(progs.length === 0) {
          log.info('No hay mensajes.');
        } else {
          const { eliminarId } = await inquirer.prompt([{
            type: 'list', name: 'eliminarId', message: 'Selecciona mensaje a eliminar:',
            choices: progs.map(p => ({name: `${p.id} - ${p.mensaje.substring(0,20)}...`, value: p.id}))
          }]);
          mensajesProgramados.eliminarProgramacion(eliminarId);
          log.success('Mensaje eliminado.');
        }
        await this.esperarEnter();
        this.menuMensajesProgramados();
        break;
      case 'volver':
        this.mostrarMenuPrincipal();
        break;
    }
  }

  async menuFormularios() {
    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Formularios / Leads:',
        choices: [
          { name: '📋 Ver leads capturados', value: 'ver' },
          { name: '🔙 Volver', value: 'volver' }
        ]
      }
    ]);

    if (opcion === 'ver') {
      const leads = formulariosLeads.obtenerLeads();
      log.separador('LEADS CAPTURADOS');
      if (leads.length === 0) {
        log.info('No hay leads capturados aún.');
      } else {
        leads.forEach((l, index) => {
          console.log(chalk.cyan(`[${index + 1}] Lead: ${l.contacto.nombre} (${l.contacto.numero})`));
          console.log(`Formulario: ${l.formulario}`);
          console.log(`Fecha: ${new Date(l.fechaCaptura).toLocaleString()}`);
          for (const [key, val] of Object.entries(l.datos)) {
            console.log(`  - ${key}: ${val}`);
          }
          console.log('---');
        });
      }
      await this.esperarEnter();
      this.menuFormularios();
    } else {
      this.mostrarMenuPrincipal();
    }
  }

  async menuControlHumano() {
    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Control Humano / Pausas:',
        choices: [
          { name: '📋 Ver contactos en pausa', value: 'ver' },
          { name: '▶️  Reactivar contacto', value: 'reactivar' },
          { name: '🔙 Volver', value: 'volver' }
        ]
      }
    ]);

    if (opcion === 'ver') {
      const pausas = controlHumano.listarContactosEnPausa();
      log.separador('CONTACTOS EN PAUSA');
      if (pausas.length === 0) {
        log.info('No hay contactos en pausa actualmente.');
      } else {
        pausas.forEach(p => {
          console.log(chalk.yellow(`Contacto: ${p.nombre} (${p.telefono})`));
          console.log(`Motivo: ${p.motivo}`);
          console.log(`En pausa hasta: ${new Date(p.hasta).toLocaleString()}`);
          console.log('---');
        });
      }
      await this.esperarEnter();
      this.menuControlHumano();
    } else if (opcion === 'reactivar') {
      const pausas = controlHumano.listarContactosEnPausa();
      if (pausas.length === 0) {
        log.info('No hay contactos en pausa.');
        await this.esperarEnter();
        this.menuControlHumano();
      } else {
        const { oderId } = await inquirer.prompt([{
          type: 'list', name: 'oderId', message: 'Selecciona contacto a reactivar:',
          choices: pausas.map(p => ({name: `${p.nombre} (${p.telefono})`, value: p.oderId}))
        }]);
        controlHumano.reactivarContacto(oderId);
        await this.esperarEnter();
        this.menuControlHumano();
      }
    } else {
      this.mostrarMenuPrincipal();
    }
  }

  mostrarEstadisticas() {
    log.separador('ESTADÍSTICAS GLOBALES');
    const stats = estadisticas.obtenerResumen();
    log.estado({
      'Mensajes Recibidos': stats.mensajesRecibidos,
      'Mensajes Enviados': stats.mensajesEnviados,
      'Reenvíos Exitosos': stats.reenviosExitosos,
      'Errores': stats.errores,
      'Alertas (Urgente)': stats.alertas?.urgente || 0,
      'Alertas (Oportunidad)': stats.alertas?.oportunidad || 0,
      'Inicio de Sesión': new Date(stats.sesionInicio).toLocaleString()
    });
    this.esperarEnter().then(() => this.mostrarMenuPrincipal());
  }

  async esperarEnter() {
    await inquirer.prompt([{
      type: 'input',
      name: 'enter',
      message: 'Presiona ENTER para continuar...'
    }]);
  }
}

export const menuCLI = new MenuCLI();
