import fs from 'fs';
import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import { whatsappClient } from './whatsappClient.js';
import { reenvioManager } from './reenvio.js';
import { estadisticas } from './estadisticas.js';
import { reportes } from './reportes.js';
import { controlHumano } from './controlHumano.js';
import { formulariosLeads } from './formulariosLeads.js';

export class Menu {
  constructor() {
    this.activo = true;
  }

  async mostrarMenuPrincipal() {
    if (!this.activo) return;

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
          { name: '🔔 Alertas al admin', value: 'alertas_admin' },
          { name: '📝 Formularios / Leads', value: 'ver_leads' },
          { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
          { name: '🤖 Respuestas automáticas', value: 'respuestas_auto' },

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
        log.info('Saliendo del menú CLI...');
        this.activo = false;
        return; // Break loop instead of process.exit(0)
      default:
        log.info('Opción en desarrollo...');
        await this.pausa();
    }

    if (this.activo) {
        await this.mostrarMenuPrincipal();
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

      reenvioManager.setConfig(respuesta.canal.id, respuesta.canal.name, reenvioManager.config.gruposDestino);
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

      reenvioManager.setConfig(reenvioManager.config.canalOrigenId, reenvioManager.config.canalOrigenNombre, respuesta.grupos);
      log.success(`${respuesta.grupos.length} grupos configurados.`);
      await this.pausa();
  }

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Formularios / Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '✅ Marcar como contactado', value: 'marcar' },
                  { name: '📤 Exportar leads', value: 'exportar' },
                  { name: '⚙️  Configurar formularios', value: 'configurar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          if (formulariosLeads.leads.length === 0) {
              log.warn('No hay leads para exportar.');
          } else {
              let csv = 'ID,Formulario,Nombre,Telefono,Fecha Captura,Estado\n';
              formulariosLeads.leads.forEach(l => {
                  csv += `${l.id},${l.formulario},${l.contacto.nombre},${l.contacto.numero},${l.fechaCaptura},${l.estado}\n`;
              });
              fs.writeFileSync('leads_export.csv', csv);
              log.success('Leads exportados a leads_export.csv');
          }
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
                  { name: '▶️  Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
                  { name: '⏱️  Cambiar días de pausa (7)', value: 'cambiar_dias' },
                  { name: '🔔 Activar/Desactivar notificación', value: 'toggle_notif' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          const paused = controlHumano.listarContactosEnPausa();
          if (paused.length === 0) {
              log.info('No hay contactos en pausa.');
          } else {
              log.estado(paused.map(p => ({
                  ...p,
                  nombre: log.redact(p.nombre),
                  id: log.redact(p.id)
              })));
          }
          await this.pausa();
      } else if (resp.opcion === 'reactivar') {
          const paused = controlHumano.listarContactosEnPausa();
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
                  choices: paused.map(c => ({ name: `${log.redact(c.nombre)} (${c.diasPausa}d) - ${c.motivo}`, value: c.id }))
              }
          ]);

          await controlHumano.reactivarContacto(sel.id);
          log.success('Contacto reactivado.');
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export const menu = new Menu();
