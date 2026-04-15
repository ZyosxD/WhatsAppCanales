import inquirer from 'inquirer';
import fs from 'fs';
import chalk from 'chalk';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
import reportes from './reportes.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';

class Menu {
  constructor() {
    this.running = true;
  }

  async mostrarMenuPrincipal() {
    while (this.running) {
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
              { name: '📝 Formularios / Leads', value: 'menu_leads' },
              { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
              { name: '🤖 Respuestas automáticas', value: 'respuestas_auto' },
              { name: '🔔 Alertas al admin', value: 'alertas_admin' },

              new inquirer.Separator('─── INFORMACIÓN ───'),
              { name: '📱 Ver todos los grupos', value: 'ver_grupos' },
              { name: '📊 Ver estadísticas', value: 'ver_stats' },
              { name: '🔄 Ver estado del sistema', value: 'ver_estado' },
              { name: '📨 Enviar reporte ahora', value: 'enviar_reporte' },

              new inquirer.Separator('─── SISTEMA ───'),
              { name: '❌ Salir', value: 'salir' }
            ]
          }
        ]);

        await this.procesarOpcion(respuesta.opcion);
    }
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
      case 'menu_leads':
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
      case 'ver_estado':
        const uptime = estadisticas.obtenerTiempoActividad();
        log.info(`Uptime: ${uptime.dias} días, ${uptime.horas} horas`);
        log.info(`WhatsApp Conectado: ${whatsappClient.estaConectado()}`);
        await this.pausa();
        break;
      case 'ver_grupos':
        const grupos = await whatsappClient.obtenerGrupos();
        log.estado(grupos.map(g => ({ nombre: g.nombre, id: g.id, participantes: g.participantes })));
        await this.pausa();
        break;
      case 'salir':
        log.info('Cerrando menú...');
        this.running = false;
        console.clear();
        break;
      default:
        log.info('Opción en desarrollo...');
        await this.pausa();
    }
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

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Formularios y Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '📤 Exportar leads (CSV)', value: 'exportar' },
                  { name: '⚙️ Configurar formularios', value: 'configurar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          if (formulariosLeads.leads.length === 0) {
              log.warn("No hay leads para exportar.");
          } else {
              let csv = "ID,Formulario,Fecha,Nombre,Telefono,DatosExtra\n";
              formulariosLeads.leads.forEach(l => {
                  const datosStr = JSON.stringify(l.datos).replace(/"/g, '""');
                  csv += `${l.id},${l.formulario},${l.fechaCaptura},"${l.contacto.nombre}","${l.contacto.numero}","${datosStr}"\n`;
              });
              fs.writeFileSync('leads_export.csv', csv);
              log.success("Leads exportados a leads_export.csv");
          }
          await this.pausa();
      } else if (resp.opcion === 'configurar') {
          log.info("Opción de configuración de formularios en desarrollo.");
          await this.pausa();
      }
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
                  { name: '⏱️ Cambiar días de pausa (7)', value: 'cambiar_dias' },
                  { name: '🔔 Activar/Desactivar notificación', value: 'toggle_notif' },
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
}

export default new Menu();
