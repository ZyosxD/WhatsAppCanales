import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import reenvioManager from './reenvio.js';
import whatsappClient from './whatsappClient.js';
import estadisticas from './estadisticas.js';
import reportes from './reportes.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import log from '../utils/logger.js';

class MenuInteractvo {
  constructor() {
    this.spinner = ora();
  }

  async mostrarMenuPrincipal() {
    console.clear();
    log.banner();
    log.info(`Estado del reenvío: ${reenvioManager.config.activo ? chalk.green('ACTIVO') : chalk.red('INACTIVO')}`);

    if (reenvioManager.config.canalOrigenNombre) {
      log.info(`Canal origen: ${chalk.yellow(reenvioManager.config.canalOrigenNombre)}`);
      log.info(`Grupos destino: ${chalk.yellow(reenvioManager.config.gruposDestino.length)}`);
    }

    console.log('\n');

    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Seleccione una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Seleccionar canal origen', value: 'origen' },
          { name: '👥 Seleccionar grupos destino', value: 'destino' },
          { name: '▶️  Iniciar/Detener reenvío', value: 'toggle' },
          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '📅 Mensajes programados', value: 'programados' },
          { name: '📝 Formularios / Leads', value: 'leads' },
          { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📱 Ver todos los grupos', value: 'grupos' },
          { name: '📊 Ver estadísticas', value: 'stats' },
          { name: '🔄 Ver estado del sistema', value: 'estado' },
          { name: '📨 Enviar reporte ahora', value: 'reporte' },
          new inquirer.Separator(),
          { name: '❌ Salir', value: 'salir' }
        ],
        pageSize: 15
      }
    ]);

    await this.procesarOpcion(opcion);
  }

  async procesarOpcion(opcion) {
    try {
      switch (opcion) {
        case 'origen':
          await this.seleccionarOrigen();
          break;
        case 'destino':
          await this.seleccionarDestino();
          break;
        case 'toggle':
          const activo = reenvioManager.toggleActivo();
          log.success(`Reenvío ${activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
          await new Promise(r => setTimeout(r, 1500));
          break;
        case 'programados':
          log.warn('Funcionalidad CLI de mensajes programados en desarrollo.');
          await new Promise(r => setTimeout(r, 1500));
          break;
        case 'leads':
          await this.menuLeads();
          break;
        case 'control_humano':
          await this.menuControlHumano();
          break;
        case 'grupos':
          await this.mostrarGrupos();
          break;
        case 'stats':
          this.mostrarEstadisticas();
          break;
        case 'estado':
          this.mostrarEstado();
          break;
        case 'reporte':
          this.spinner.start('Generando y enviando reporte...');
          await reportes.enviarReporte();
          this.spinner.succeed('Reporte enviado');
          await new Promise(r => setTimeout(r, 2000));
          break;
        case 'salir':
          log.info('Cerrando menú...');
          return;
      }
    } catch (error) {
      log.error('Error en el menú', error);
      await new Promise(r => setTimeout(r, 3000));
    }

    await this.mostrarMenuPrincipal();
  }

  async seleccionarOrigen() {
    this.spinner.start('Cargando canales...');
    const canales = await whatsappClient.obtenerCanales();
    this.spinner.stop();

    if (canales.length === 0) {
      log.warn('No se encontraron canales. Asegúrate de estar suscrito al menos a uno.');
      await new Promise(r => setTimeout(r, 2000));
      return;
    }

    const { canal } = await inquirer.prompt([{
      type: 'list',
      name: 'canal',
      message: 'Selecciona el canal origen:',
      choices: canales.map(c => ({ name: c.name, value: c }))
    }]);

    reenvioManager.setConfig(canal.id._serialized, canal.name, reenvioManager.config.gruposDestino);
    log.success(`Canal origen configurado: ${canal.name}`);
    await new Promise(r => setTimeout(r, 1500));
  }

  async seleccionarDestino() {
    this.spinner.start('Cargando grupos...');
    const grupos = await whatsappClient.obtenerGrupos();
    this.spinner.stop();

    const gruposValidos = grupos.filter(g => g.puedoEscribir);

    if (gruposValidos.length === 0) {
      log.warn('No se encontraron grupos donde puedas escribir.');
      await new Promise(r => setTimeout(r, 2000));
      return;
    }

    const { seleccionados } = await inquirer.prompt([{
      type: 'checkbox',
      name: 'seleccionados',
      message: 'Selecciona los grupos destino (Espacio para seleccionar, Enter para confirmar):',
      choices: gruposValidos.map(g => ({ name: `${g.nombre} (${g.participantes} part.)`, value: { id: g.id, nombre: g.nombre } })),
      pageSize: 15
    }]);

    reenvioManager.setConfig(reenvioManager.config.canalOrigenId, reenvioManager.config.canalOrigenNombre, seleccionados);
    log.success(`${seleccionados.length} grupos configurados como destino.`);
    await new Promise(r => setTimeout(r, 1500));
  }

  async mostrarGrupos() {
    this.spinner.start('Cargando información de grupos...');
    const grupos = await whatsappClient.obtenerGrupos();
    this.spinner.stop();

    const table = new Table({
      head: ['Nombre', 'Participantes', 'Puede Escribir', 'Solo Admins'],
      style: { head: ['cyan'] }
    });

    grupos.forEach(g => {
      table.push([
        g.nombre.substring(0, 30),
        g.participantes,
        g.puedoEscribir ? chalk.green('Sí') : chalk.red('No'),
        g.soloAdmins ? chalk.yellow('Sí') : chalk.gray('No')
      ]);
    });

    console.log(table.toString());

    await inquirer.prompt([{ type: 'input', name: 'continuar', message: 'Presiona Enter para continuar...' }]);
  }

  mostrarEstadisticas() {
    const stats = estadisticas.obtenerEstadisticas();
    log.separador('ESTADÍSTICAS GLOBALES');
    console.log(`Mensajes Recibidos: ${chalk.cyan(stats.mensajesRecibidos)}`);
    console.log(`Mensajes Enviados: ${chalk.cyan(stats.mensajesEnviados)}`);
    console.log(`Reenvíos Exitosos: ${chalk.green(stats.reenviosExitosos)}`);
    console.log(`Errores: ${chalk.red(stats.errores)}`);
    console.log(`Inicio de Sesión: ${chalk.gray(new Date(stats.sesionInicio).toLocaleString())}`);
    log.separador();

    const table = new Table({ head: ['Hora', 'Mensajes'], style: { head: ['cyan'] } });
    for (const [hora, count] of Object.entries(stats.porHora || {})) {
       table.push([`${hora}:00`, count]);
    }
    console.log(table.toString());

  }

  mostrarEstado() {
     log.separador('ESTADO DEL SISTEMA');
     log.estado({
        'Conexión WhatsApp': whatsappClient.estaConectado() ? chalk.green('Conectado') : chalk.red('Desconectado'),
        'Reenvío Masivo': reenvioManager.config.activo ? chalk.green('Activo') : chalk.yellow('Inactivo'),
        'Leads Capturados': formulariosLeads.leads.length,
        'Contactos Pausados': Object.keys(controlHumano.contactosEnPausa).length
     });
     log.separador();
  }

  async menuControlHumano() {
    console.clear();
    const { opc } = await inquirer.prompt([{
      type: 'list',
      name: 'opc',
      message: '─── CONTROL HUMANO ───',
      choices: [
        { name: '📋 Ver contactos en pausa', value: 'ver' },
        { name: '▶️  Reactivar contacto', value: 'reactivar' },
        { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
        { name: '🔙 Volver', value: 'volver' }
      ]
    }]);

    if (opc === 'ver') {
      const pausas = Object.values(controlHumano.contactosEnPausa);
      if (pausas.length === 0) {
        log.info('No hay contactos en pausa actualmente.');
      } else {
        const table = new Table({ head: ['Nombre', 'Teléfono', 'Motivo', 'Hasta'], style: { head: ['cyan'] } });
        pausas.forEach(p => table.push([log.redact(p.nombre), log.redact(p.telefono || p.id), p.motivo, new Date(p.hasta).toLocaleDateString()]));
        console.log(table.toString());
      }
      await inquirer.prompt([{ type: 'input', name: 'c', message: 'Enter para continuar' }]);
    } else if (opc === 'reactivar') {
       const pausas = Object.values(controlHumano.contactosEnPausa);
       if (pausas.length === 0) {
           log.info('No hay contactos para reactivar.');
           await new Promise(r => setTimeout(r, 1500));
       } else {
           const { selec } = await inquirer.prompt([{
               type: 'list',
               name: 'selec',
               message: 'Selecciona a quién reactivar:',
               choices: pausas.map(p => ({ name: `${p.nombre} (${p.motivo})`, value: p.id }))
           }]);
           delete controlHumano.contactosEnPausa[selec];
           controlHumano.guardarDatos();
           log.success('Contacto reactivado exitosamente.');
           await new Promise(r => setTimeout(r, 1500));
       }
    } else if (opc === 'pausar') {
        const { tel, dias } = await inquirer.prompt([
            { type: 'input', name: 'tel', message: 'Ingresa el número con código de país (ej. 52155...):' },
            { type: 'input', name: 'dias', message: '¿Cuántos días de pausa?', default: '7' }
        ]);
        await controlHumano.pausarContacto(`${tel.replace(/\D/g, '')}@c.us`, 'Manual', 'Pausado manualmente', parseInt(dias));
        await new Promise(r => setTimeout(r, 1500));
    }
  }

  async menuLeads() {
      console.clear();
      const { opc } = await inquirer.prompt([{
          type: 'list',
          name: 'opc',
          message: '─── FORMULARIOS / LEADS ───',
          choices: [
              { name: '📋 Ver leads capturados', value: 'ver' },
              { name: '📤 Exportar leads', value: 'exportar' },
              { name: '🔙 Volver', value: 'volver' }
          ]
      }]);

      if (opc === 'ver') {
          if (formulariosLeads.leads.length === 0) {
              log.info('No hay leads registrados aún.');
          } else {
              const table = new Table({ head: ['Formulario', 'Nombre', 'Teléfono', 'Fecha'], style: { head: ['cyan'] } });
              formulariosLeads.leads.forEach(l => {
                  table.push([l.formulario, log.redact(l.contacto.nombre), log.redact(l.contacto.numero), new Date(l.fechaCaptura).toLocaleDateString()]);
              });
              console.log(table.toString());
          }
          await inquirer.prompt([{ type: 'input', name: 'c', message: 'Enter para continuar' }]);
      } else if (opc === 'exportar') {
          if (formulariosLeads.leads.length === 0) {
              log.warn('No hay datos para exportar.');
          } else {
              let csv = 'ID,Formulario,Nombre,Telefono,Fecha\n';
              formulariosLeads.leads.forEach(l => {
                  csv += `${l.id},${l.formulario},${l.contacto.nombre},${l.contacto.numero},${l.fechaCaptura}\n`;
              });
              import('fs').then(fs => fs.writeFileSync('leads_export.csv', csv));
              log.success('Exportado correctamente a leads_export.csv');
          }
          await new Promise(r => setTimeout(r, 1500));
      }
  }

}

export default new MenuInteractvo();
