import inquirer from 'inquirer';
import chalk from 'chalk';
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
          { name: '📝 Formularios / Leads', value: 'formularios_leads' },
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
      case 'formularios_leads':
          await this.menuFormulariosLeads();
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
                  { name: '▶️  Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
                  { name: '⏱️  Cambiar días de pausa', value: 'config_dias' },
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
      } else if (resp.opcion === 'pausar') {
          const params = await inquirer.prompt([
              {
                  type: 'input',
                  name: 'numero',
                  message: 'Ingrese el número con código de país (ej. 13851234567):',
                  validate: input => input.length > 5 || 'Número inválido'
              },
              {
                  type: 'input',
                  name: 'motivo',
                  message: 'Motivo de pausa:'
              },
              {
                  type: 'number',
                  name: 'dias',
                  message: `Días de pausa (default ${controlHumano.config.diasPausaDefault}):`,
                  default: controlHumano.config.diasPausaDefault
              }
          ]);

          const from = `${params.numero}@c.us`;
          await controlHumano.pausarContacto(from, 'Usuario', params.motivo || 'Manual', params.dias);
          log.success(`Contacto ${params.numero} pausado por ${params.dias} días.`);
          await this.pausa();
      } else if (resp.opcion === 'config_dias') {
          const respDias = await inquirer.prompt([
              {
                  type: 'number',
                  name: 'dias',
                  message: 'Ingrese días de pausa por defecto:',
                  default: controlHumano.config.diasPausaDefault
              }
          ]);
          controlHumano.config.diasPausaDefault = respDias.dias;
          controlHumano.guardarDatos();
          log.success(`Días de pausa configurados a ${respDias.dias}`);
          await this.pausa();
      } else if (resp.opcion === 'toggle_notif') {
          controlHumano.config.notificarInstantaneo = !controlHumano.config.notificarInstantaneo;
          controlHumano.guardarDatos();
          log.success(`Notificación instantánea: ${controlHumano.config.notificarInstantaneo ? 'ACTIVADA' : 'DESACTIVADA'}`);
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
                  { name: '📋 Ver mensajes programados', value: 'ver' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.info('Mostrando mensajes programados (no implementado en esta vista por brevedad)');
          await this.pausa();
      }
  }

  async menuFormulariosLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Formularios y Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver_leads' },
                  { name: '📤 Exportar leads a CSV', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver_leads') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          import('fs').then(fs => {
              const leads = formulariosLeads.leads;
              if (leads.length === 0) {
                  log.info('No hay leads para exportar.');
                  return;
              }
              let csv = "ID,Formulario,Nombre,Teléfono,Fecha,Estado\n";
              leads.forEach(l => {
                  csv += `${l.id},${l.formulario},${l.contacto.nombre},${l.contacto.numero},${l.fechaCaptura},${l.estado}\n`;
              });
              fs.writeFileSync('leads_export.csv', csv);
              log.success('Leads exportados a leads_export.csv');
          }).catch(err => log.error('Error exportando leads', err));
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
