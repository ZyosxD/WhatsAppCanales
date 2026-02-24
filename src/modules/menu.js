import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import mensajesProgramados from './mensajesProgramados.js';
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
          log.estado(formulariosLeads.leads);
          await this.pausa();
          break;
      case 'mensajes_prog':
          await this.menuMensajesProgramados();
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
                  { name: '📋 Listar programados', value: 'listar' },
                  { name: '➕ Agregar nuevo', value: 'agregar' },
                  { name: '🗑️ Eliminar', value: 'eliminar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'listar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.info('No hay mensajes programados.');
          } else {
              log.separador('MENSAJES PROGRAMADOS');
              mensajesProgramados.programaciones.forEach(p => {
                  const info = p.recurrente ? `🔄 Diario ${p.horaRecurrente}` : `📅 ${new Date(p.fechaHora).toLocaleString()}`;
                  console.log(chalk.cyan(`[${p.id}]`) + ` ${info}`);
                  console.log(chalk.gray(`Destinos: ${p.destinos.length} | Estado: ${p.activo ? 'Activo' : 'Inactivo'}`));
                  console.log(`"${p.mensaje}"`);
                  console.log('');
              });
          }
          await this.pausa();
      } else if (resp.opcion === 'agregar') {
          await this.agregarMensajeProgramado();
      } else if (resp.opcion === 'eliminar') {
          if (mensajesProgramados.programaciones.length === 0) {
              log.warn('No hay nada para eliminar.');
              await this.pausa();
              return;
          }
          const sel = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'id',
                  message: 'Seleccione mensaje a eliminar:',
                  choices: mensajesProgramados.programaciones.map(p => ({
                      name: `[${p.id}] ${p.mensaje.substring(0, 30)}...`,
                      value: p.id
                  }))
              }
          ]);
          mensajesProgramados.eliminarProgramacion(sel.id);
          await this.pausa();
      }
  }

  async agregarMensajeProgramado() {
      const grupos = await whatsappClient.obtenerGrupos();
      if (grupos.length === 0) {
          log.warn('No hay grupos disponibles.');
          await this.pausa();
          return;
      }

      const datos = await inquirer.prompt([
          {
              type: 'input',
              name: 'mensaje',
              message: 'Escribe el mensaje:',
              validate: input => input.length > 0 ? true : 'El mensaje no puede estar vacío'
          },
          {
              type: 'checkbox',
              name: 'destinos',
              message: 'Selecciona grupos destino:',
              choices: grupos.map(g => ({ name: g.nombre, value: g.id })),
              validate: input => input.length > 0 ? true : 'Debes seleccionar al menos un grupo'
          },
          {
              type: 'confirm',
              name: 'recurrente',
              message: '¿Es un mensaje recurrente (diario)?',
              default: false
          }
      ]);

      let fechaHora = null;
      let horaRecurrente = null;

      if (datos.recurrente) {
          const tiempo = await inquirer.prompt([
              {
                  type: 'input',
                  name: 'hora',
                  message: 'Hora de envío (HH:mm) formato 24h:',
                  validate: input => /^([01]\d|2[0-3]):([0-5]\d)$/.test(input) ? true : 'Formato inválido. Usa HH:mm (ej: 09:30)'
              }
          ]);
          horaRecurrente = tiempo.hora;
      } else {
           const tiempo = await inquirer.prompt([
              {
                  type: 'input',
                  name: 'fecha',
                  message: 'Fecha y hora (YYYY-MM-DD HH:mm):',
                  validate: input => !isNaN(Date.parse(input)) ? true : 'Fecha inválida. Usa YYYY-MM-DD HH:mm'
              }
          ]);
          fechaHora = new Date(tiempo.fecha).toISOString();
      }

      const nuevo = {
          id: `prog_${Date.now()}`,
          mensaje: datos.mensaje,
          destinos: datos.destinos,
          recurrente: datos.recurrente,
          fechaHora,
          horaRecurrente,
          activo: true,
          enviado: false
      };

      mensajesProgramados.agregarProgramacion(nuevo);
      await this.pausa();
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
