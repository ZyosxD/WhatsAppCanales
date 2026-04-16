import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import reenvioManager from './reenvio.js';
import whatsappClient from './whatsappClient.js';
import controlHumano from './controlHumano.js';
import estadisticas from './estadisticas.js';
import reportes from './reportes.js';
import formulariosLeads from './formulariosLeads.js';
import log from '../utils/logger.js';

class MenuCLI {
  async mostrarMenuPrincipal() {
    console.log('\n');
    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: '=== PANEL DE CONTROL ===',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Configurar Canal y Grupos', value: 'config_reenvio' },
          { name: '▶️  Iniciar/Detener reenvío', value: 'toggle_reenvio' },
          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '🎛️  Control humano / Pausas', value: 'menu_control' },
          { name: '📝 Formularios / Leads', value: 'menu_leads' },
          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📊 Ver estadísticas', value: 'ver_stats' },
          { name: '🔄 Ver estado del sistema', value: 'ver_estado' },
          { name: '📨 Enviar reporte ahora', value: 'enviar_reporte' },
          new inquirer.Separator(),
          { name: '❌ Salir', value: 'salir' },
        ],
        pageSize: 15
      }
    ]);

    await this.procesarOpcion(opcion);
  }

  async procesarOpcion(opcion) {
    try {
      switch (opcion) {
        case 'config_reenvio':
          await this.configurarReenvio();
          break;
        case 'toggle_reenvio':
          const activo = reenvioManager.toggleActivo();
          log.success(`Reenvío de canales ${activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
          break;
        case 'menu_control':
          await this.mostrarMenuControl();
          return;
        case 'menu_leads':
          await this.mostrarMenuLeads();
          return;
        case 'ver_stats':
          this.mostrarEstadisticas();
          break;
        case 'ver_estado':
          this.mostrarEstado();
          break;
        case 'enviar_reporte':
          await reportes.enviarReporte();
          break;
        case 'salir':
          console.clear();
          log.info('Saliendo del menú interactivo. El bot sigue funcionando en segundo plano.');
          return; // Breaking loop gracefully as per memory
      }
    } catch (error) {
      log.error('Error en menú', error.message);
    }

    // Return to main menu
    setTimeout(() => this.mostrarMenuPrincipal(), 1000);
  }

  async configurarReenvio() {
      const spinner = ora('Cargando canales y grupos...').start();
      try {
          const canales = await whatsappClient.obtenerCanales();
          const grupos = await whatsappClient.obtenerGrupos();
          spinner.stop();

          if (canales.length === 0) {
              log.warn('No estás suscrito a ningún canal de WhatsApp.');
              return;
          }

          const { canalId } = await inquirer.prompt([{
              type: 'list',
              name: 'canalId',
              message: 'Selecciona el Canal de ORIGEN:',
              choices: canales.map(c => ({ name: c.name, value: c.id._serialized }))
          }]);

          const canalSeleccionado = canales.find(c => c.id._serialized === canalId);

          const { gruposIds } = await inquirer.prompt([{
              type: 'checkbox',
              name: 'gruposIds',
              message: 'Selecciona los Grupos de DESTINO:',
              choices: grupos.filter(g => g.puedoEscribir).map(g => ({ name: g.nombre, value: g.id }))
          }]);

          if (gruposIds.length === 0) {
              log.warn('No seleccionaste ningún grupo destino.');
              return;
          }

          const gruposDestino = grupos.filter(g => gruposIds.includes(g.id)).map(g => ({ id: g.id, nombre: g.nombre }));

          reenvioManager.setConfig(canalId, canalSeleccionado.name, gruposDestino);
          log.success(`Configuración guardada: 1 Canal -> ${gruposDestino.length} Grupos`);

      } catch (error) {
          spinner.stop();
          log.error('Error configurando reenvío', error.message);
      }
  }

  async mostrarMenuControl() {
      const { opt } = await inquirer.prompt([{
          type: 'list',
          name: 'opt',
          message: '=== CONTROL HUMANO ===',
          choices: [
              { name: '📋 Ver contactos en pausa', value: 'ver_pausas' },
              { name: '▶️  Reactivar contacto', value: 'reactivar' },
              { name: '⬅️  Volver al menú principal', value: 'volver' }
          ]
      }]);

      if (opt === 'ver_pausas') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length === 0) {
              log.info('No hay contactos en pausa actualmente.');
          } else {
              const table = new Table({ head: ['Nombre', 'Número', 'Motivo', 'Hasta'] });
              pausas.forEach(p => table.push([p.nombre, log.redact(p.id.replace('@c.us', '')), p.motivo, new Date(p.hasta).toLocaleDateString()]));
              console.log(table.toString());
          }
      } else if (opt === 'reactivar') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length > 0) {
              const { id } = await inquirer.prompt([{
                  type: 'list',
                  name: 'id',
                  message: 'Selecciona el contacto a reactivar:',
                  choices: pausas.map(p => ({ name: `${p.nombre} (${p.id.replace('@c.us', '')})`, value: p.id }))
              }]);
              await controlHumano.reactivarContacto(id);
          } else {
              log.info('No hay contactos en pausa para reactivar.');
          }
      }

      if (opt !== 'volver') {
          setTimeout(() => this.mostrarMenuControl(), 1000);
      } else {
          this.mostrarMenuPrincipal();
      }
  }

  async mostrarMenuLeads() {
      const { opt } = await inquirer.prompt([{
          type: 'list',
          name: 'opt',
          message: '=== FORMULARIOS / LEADS ===',
          choices: [
              { name: '📋 Ver leads capturados', value: 'ver_leads' },
              { name: '⬅️  Volver al menú principal', value: 'volver' }
          ]
      }]);

      if (opt === 'ver_leads') {
          const leads = formulariosLeads.leads;
          if (leads.length === 0) {
              log.info('No hay leads capturados aún.');
          } else {
              const table = new Table({ head: ['Fecha', 'Formulario', 'Nombre', 'Teléfono'] });
              leads.slice(-10).forEach(l => {
                  table.push([
                      new Date(l.fechaCaptura).toLocaleDateString(),
                      l.formulario,
                      l.contacto.nombre,
                      log.redact(l.contacto.numero)
                  ]);
              });
              console.log(table.toString());
              if (leads.length > 10) log.info(`Mostrando últimos 10 leads de ${leads.length} totales.`);
          }
      }

      if (opt !== 'volver') {
          setTimeout(() => this.mostrarMenuLeads(), 1000);
      } else {
          this.mostrarMenuPrincipal();
      }
  }

  mostrarEstadisticas() {
      const d = estadisticas.obtenerResumen();
      const table = new Table({
          head: ['Métrica', 'Valor'],
          colWidths: [30, 20]
      });
      table.push(
          ['Mensajes Recibidos', d.mensajesRecibidos],
          ['Mensajes Enviados', d.mensajesEnviados],
          ['Errores', d.errores],
          ['Reenvíos Exitosos', d.reenviosExitosos],
          ['Alertas Urgentes', d.alertas.urgente]
      );
      console.log(table.toString());
  }

  mostrarEstado() {
      log.estado({
          'WhatsApp Conectado': whatsappClient.estaConectado(),
          'Reenvío Activo': reenvioManager.config.activo,
          'Uptime': reportes.calcularUptime(),
          'Contactos Pausados': controlHumano.listarContactosEnPausa().length
      });
  }
}

export default new MenuCLI();
