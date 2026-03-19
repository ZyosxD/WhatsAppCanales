import inquirer from 'inquirer';
import chalk from 'chalk';
import fs from 'fs';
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
          { name: '📝 Formularios / Leads', value: 'menu_leads' },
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

  async menuLeads() {
      const resp = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Menú Leads:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver' },
                  { name: '📤 Exportar leads a CSV', value: 'exportar' },
                  { name: '🔙 Volver', value: 'volver' }
              ]
          }
      ]);

      if (resp.opcion === 'ver') {
          log.estado(formulariosLeads.leads);
          await this.pausa();
      } else if (resp.opcion === 'exportar') {
          if (formulariosLeads.leads.length === 0) {
              log.info('No hay leads para exportar.');
              await this.pausa();
              return;
          }
          try {
              let csv = 'ID,Formulario,Fecha,Nombre,Telefono,Datos\n';
              for (const lead of formulariosLeads.leads) {
                  const datosStr = Object.entries(lead.datos).map(([k, v]) => `${k}:${v}`).join('; ');
                  csv += `"${lead.id}","${lead.formulario}","${lead.fechaCaptura}","${lead.contacto.nombre}","${lead.contacto.numero}","${datosStr}"\n`;
              }
              const { atomicWriteFileSync } = await import('../utils/fileUtils.js');
              atomicWriteFileSync('leads_export.csv', csv);
              log.success('Leads exportados a leads_export.csv');
          } catch (error) {
              log.error('Error exportando leads', error);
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
                  { name: '▶️ Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️ Pausar contacto manualmente', value: 'pausar' },
                  { name: `⏱️ Cambiar días de pausa (${controlHumano.config.diasPausaDefault})`, value: 'cambiar_dias' },
                  { name: `🔔 Notificación instantánea (${controlHumano.config.notificarInstantaneo ? 'Activa' : 'Inactiva'})`, value: 'toggle_notif' },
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

          await controlHumano.reactivarContacto(sel.id);
          log.success('Contacto reactivado.');
          await this.pausa();
      } else if (resp.opcion === 'cambiar_dias') {
          const ans = await inquirer.prompt([{
              type: 'number',
              name: 'dias',
              message: 'Nuevos días de pausa por defecto:'
          }]);
          if (ans.dias > 0) {
              controlHumano.setDiasPausa(ans.dias);
              log.success(`Días de pausa actualizados a ${ans.dias}.`);
          }
          await this.pausa();
      } else if (resp.opcion === 'toggle_notif') {
          controlHumano.setNotificacionInstantanea(!controlHumano.config.notificarInstantaneo);
          log.success(`Notificación instantánea ${controlHumano.config.notificarInstantaneo ? 'activada' : 'desactivada'}.`);
          await this.pausa();
      } else if (resp.opcion === 'pausar') {
          const ans = await inquirer.prompt([
              { type: 'input', name: 'numero', message: 'Número con código de país (ej. 52155...):' },
              { type: 'input', name: 'motivo', message: 'Motivo de la pausa:' },
              { type: 'number', name: 'dias', message: 'Días de pausa (0 para usar default):' }
          ]);
          if (ans.numero) {
              const from = ans.numero.includes('@') ? ans.numero : `${ans.numero}@c.us`;
              await controlHumano.pausarContacto(from, 'Manual', ans.motivo || 'Pausa manual', ans.dias || null);
              log.success(`Contacto ${ans.numero} pausado.`);
          }
          await this.pausa();
      }
  }

  async pausa() {
    await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presione Enter para continuar...' }]);
  }
}

export default new Menu();
