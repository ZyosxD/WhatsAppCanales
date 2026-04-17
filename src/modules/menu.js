import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import fs from 'fs';
import path from 'path';

import { reenvioManager } from './reenvio.js';
import { controlHumano } from './controlHumano.js';
import { formulariosLeads } from './formulariosLeads.js';
import { reportes } from './reportes.js';
import { estadisticas } from './estadisticas.js';
import { mensajesProgramados } from './mensajesProgramados.js';
import { log } from '../utils/logger.js';
import { whatsappClient } from './whatsappClient.js';
import { ENV } from '../utils/env.js';

class MenuInteractiva {
  constructor() {
    this.activo = false;
  }

  async mostrarMenu() {
    this.activo = true;
    while (this.activo) {
      console.clear();
      log.banner();

      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Selecciona una opción:',
          pageSize: 20,
          choices: [
            new inquirer.Separator('─── REENVÍO DE CANALES ───'),
            { name: '📺 Seleccionar canal origen', value: 'canal' },
            { name: '👥 Seleccionar grupos destino', value: 'grupos' },
            { name: `▶️  ${reenvioManager.config.activo ? 'Detener' : 'Iniciar'} reenvío`, value: 'toggle_reenvio' },
            new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
            { name: '📅 Mensajes programados', value: 'programados' },
            { name: '🔔 Alertas al admin', value: 'alertas' },
            { name: '📝 Formularios / Leads', value: 'leads' },
            { name: '🎛️  Control humano / Pausas', value: 'pausas' },
            { name: '🤖 Respuestas automáticas', value: 'respuestas' },
            new inquirer.Separator('─── INFORMACIÓN ───'),
            { name: '📱 Ver todos los grupos', value: 'ver_grupos' },
            { name: '📊 Ver estadísticas', value: 'ver_stats' },
            { name: '🔄 Ver estado del sistema', value: 'estado' },
            { name: '📨 Enviar reporte ahora', value: 'enviar_reporte' },
            new inquirer.Separator(''),
            { name: '❌ Salir', value: 'salir' },
          ]
        }
      ]);

      await this.procesarOpcion(opcion);
    }
  }

  async procesarOpcion(opcion) {
    try {
      switch (opcion) {
        case 'canal':
          await this.seleccionarCanal();
          break;
        case 'grupos':
          await this.seleccionarGrupos();
          break;
        case 'toggle_reenvio':
          const activo = reenvioManager.toggleActivo();
          log.success(`Sistema de reenvío ${activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
          await this.esperarEnter();
          break;
        case 'programados':
          await this.menuProgramados();
          break;
        case 'pausas':
          await this.menuControlHumano();
          break;
        case 'leads':
          await this.menuLeads();
          break;
        case 'ver_stats':
          this.mostrarEstadisticas();
          await this.esperarEnter();
          break;
        case 'ver_grupos':
          await this.mostrarGruposInfo();
          await this.esperarEnter();
          break;
        case 'enviar_reporte':
          const reporte = reportes.generarReporteTexto();
          if (ENV.admin.numero) {
            const adminId = ENV.admin.numero.includes('@') ? ENV.admin.numero : `${ENV.admin.numero}@c.us`;
            await whatsappClient.enviarMensaje(adminId, reporte);
            log.success('Reporte enviado.');
          } else {
            log.error('No hay número de admin configurado.');
          }
          await this.esperarEnter();
          break;
        case 'salir':
          this.activo = false;
          console.clear();
          log.info('Menú cerrado. El bot sigue ejecutándose en segundo plano.');
          break;
        default:
          log.info('Opción en desarrollo.');
          await this.esperarEnter();
      }
    } catch (err) {
      log.error('Error en menú:', err.message);
      await this.esperarEnter();
    }
  }

  async menuControlHumano() {
    let volver = false;
    while (!volver) {
      console.clear();
      log.separador('CONTROL HUMANO / PAUSAS');

      const pausados = controlHumano.listarContactosEnPausa();
      console.log(chalk.cyan(`Contactos en pausa actualmente: ${pausados.length}\n`));

      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Selecciona una opción:',
          choices: [
            { name: '📋 Ver contactos en pausa', value: 'ver' },
            { name: '▶️  Reactivar contacto', value: 'reactivar' },
            { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
            { name: `⏱️  Cambiar días de pausa (${controlHumano.datos.config.diasPausaDefault})`, value: 'cambiar_dias' },
            { name: `🔔 Notificación instantánea: ${controlHumano.datos.config.notificarInstantaneo ? 'ON' : 'OFF'}`, value: 'toggle_noti' },
            { name: '⬅️  Volver', value: 'volver' }
          ]
        }
      ]);

      switch (opcion) {
        case 'ver':
          if (pausados.length === 0) {
            log.info('No hay contactos en pausa.');
          } else {
            const table = new Table({
              head: ['Nombre', 'Teléfono', 'Motivo', 'Hasta'],
              style: { head: ['cyan'] }
            });
            pausados.forEach(p => {
              const hasta = new Date(p.hasta).toLocaleDateString();
              table.push([p.nombre, log.redact(p.telefono), p.motivo, hasta]);
            });
            console.log(table.toString());
          }
          await this.esperarEnter();
          break;
        case 'reactivar':
          if (pausados.length === 0) {
            log.info('No hay contactos para reactivar.');
          } else {
            const { idToReactivate } = await inquirer.prompt([{
              type: 'list',
              name: 'idToReactivate',
              message: 'Selecciona el contacto a reactivar:',
              choices: pausados.map(p => ({ name: `${p.nombre} (${p.telefono})`, value: p.oderId }))
            }]);
            await controlHumano.reactivarContacto(idToReactivate);
            log.success('Contacto reactivado.');
          }
          await this.esperarEnter();
          break;
        case 'pausar':
          const { numPausar, nombrePausar, diasPausar } = await inquirer.prompt([
            { type: 'input', name: 'numPausar', message: 'Número de WhatsApp (ej. 123456789):' },
            { type: 'input', name: 'nombrePausar', message: 'Nombre del contacto:' },
            { type: 'number', name: 'diasPausar', message: 'Días de pausa:', default: 7 }
          ]);
          if (numPausar) {
            await controlHumano.pausarContacto(`${numPausar}@c.us`, nombrePausar, numPausar, 'Pausa Manual', diasPausar);
            log.success('Contacto pausado.');
          }
          await this.esperarEnter();
          break;
        case 'cambiar_dias':
          const { nuevosDias } = await inquirer.prompt([{
            type: 'number', name: 'nuevosDias', message: 'Nuevos días por defecto:', default: 7
          }]);
          await controlHumano.setDiasPausa(nuevosDias);
          log.success('Días actualizados.');
          await this.esperarEnter();
          break;
        case 'toggle_noti':
          await controlHumano.setNotificacionInstantanea(!controlHumano.datos.config.notificarInstantaneo);
          break;
        case 'volver':
          volver = true;
          break;
      }
    }
  }

  async menuLeads() {
    let volver = false;
    while (!volver) {
      console.clear();
      log.separador('FORMULARIOS Y LEADS');
      const leads = formulariosLeads.leads;

      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Selecciona una opción:',
          choices: [
            { name: `📋 Ver leads capturados (${leads.length})`, value: 'ver' },
            { name: '✅ Marcar como contactado', value: 'marcar' },
            { name: '📤 Exportar leads', value: 'exportar' },
            { name: '⚙️  Configurar formularios', value: 'config' },
            { name: '⬅️  Volver', value: 'volver' }
          ]
        }
      ]);

      switch (opcion) {
        case 'ver':
          if (leads.length === 0) {
            log.info('No hay leads.');
          } else {
            const table = new Table({ head: ['Nombre', 'Teléfono', 'Form', 'Estado', 'Fecha'] });
            leads.forEach(l => {
              const d = new Date(l.fechaCaptura).toLocaleDateString();
              table.push([l.contacto.nombre, log.redact(l.contacto.numero), l.formulario, l.estado, d]);
            });
            console.log(table.toString());
          }
          await this.esperarEnter();
          break;
        case 'marcar':
          const nuevos = leads.filter(l => l.estado === 'nuevo');
          if (nuevos.length === 0) {
            log.info('No hay leads nuevos.');
          } else {
            const { idLead } = await inquirer.prompt([{
              type: 'list',
              name: 'idLead',
              message: 'Selecciona el lead contactado:',
              choices: nuevos.map(l => ({ name: `${l.contacto.nombre} (${l.formulario})`, value: l.id }))
            }]);
            formulariosLeads.marcarComoContactado(idLead);
            log.success('Lead actualizado.');
          }
          await this.esperarEnter();
          break;
        case 'exportar':
          if (leads.length > 0) {
            try {
              let csv = 'ID,Nombre,Telefono,Formulario,Estado,Fecha,DatosExtra\n';
              leads.forEach(l => {
                const extra = JSON.stringify(l.datos).replace(/,/g, ';').replace(/"/g, '');
                csv += `${l.id},${l.contacto.nombre},${l.contacto.numero},${l.formulario},${l.estado},${l.fechaCaptura},"${extra}"\n`;
              });
              fs.writeFileSync('leads_export.csv', csv, 'utf-8');
              log.success('Leads exportados a leads_export.csv');
            } catch (err) {
              log.error('Error exportando', err.message);
            }
          } else {
            log.info('No hay leads.');
          }
          await this.esperarEnter();
          break;
        case 'config':
          log.info('Configuración de forms desde CLI en desarrollo.');
          await this.esperarEnter();
          break;
        case 'volver':
          volver = true;
          break;
      }
    }
  }

  async menuProgramados() {
    let volver = false;
    while (!volver) {
      console.clear();
      log.separador('MENSAJES PROGRAMADOS');

      const { opcion } = await inquirer.prompt([
        {
          type: 'list',
          name: 'opcion',
          message: 'Selecciona una opción:',
          choices: [
            { name: `📋 Ver mensajes (${mensajesProgramados.mensajes.length})`, value: 'ver' },
            { name: '➕ Programar nuevo mensaje', value: 'nuevo' },
            { name: '❌ Eliminar mensaje', value: 'eliminar' },
            { name: '⬅️  Volver', value: 'volver' }
          ]
        }
      ]);

      switch (opcion) {
        case 'ver':
          if (mensajesProgramados.mensajes.length === 0) {
            log.info('No hay mensajes programados.');
          } else {
            const table = new Table({ head: ['ID', 'Mensaje', 'Recurrente', 'Hora/Fecha', 'Activo'] });
            mensajesProgramados.mensajes.forEach(m => {
              const infoTime = m.recurrente ? `Diario ${m.horaRecurrente}` : m.fechaHora;
              const preview = m.mensaje.substring(0, 20) + '...';
              table.push([m.id, preview, m.recurrente ? 'Sí' : 'No', infoTime, m.activo ? 'Sí' : 'No']);
            });
            console.log(table.toString());
          }
          await this.esperarEnter();
          break;
        case 'nuevo':
          log.info('Funcionalidad CLI simplificada para demo. Por favor agregar por UI u otros medios.');
          await this.esperarEnter();
          break;
        case 'eliminar':
          if (mensajesProgramados.mensajes.length > 0) {
            const { idBorrar } = await inquirer.prompt([{
              type: 'list',
              name: 'idBorrar',
              message: 'Selecciona el mensaje a eliminar:',
              choices: mensajesProgramados.mensajes.map(m => ({ name: m.id, value: m.id }))
            }]);
            await mensajesProgramados.eliminarMensaje(idBorrar);
            log.success('Mensaje eliminado.');
          } else {
            log.info('No hay mensajes.');
          }
          await this.esperarEnter();
          break;
        case 'volver':
          volver = true;
          break;
      }
    }
  }

  async seleccionarCanal() {
    const spinner = ora('Obteniendo canales...').start();
    const canales = await whatsappClient.obtenerCanales();
    spinner.stop();

    if (canales.length === 0) {
      log.warn('No se encontraron canales.');
      await this.esperarEnter();
      return;
    }

    const { canalId } = await inquirer.prompt([{
      type: 'list',
      name: 'canalId',
      message: 'Selecciona el canal de origen:',
      choices: canales.map(c => ({ name: c.nombre, value: c.id }))
    }]);

    const canal = canales.find(c => c.id === canalId);
    reenvioManager.config.canalOrigenId = canal.id;
    reenvioManager.config.canalOrigenNombre = canal.nombre;
    reenvioManager.guardarConfiguracion();

    log.success(`Canal seleccionado: ${canal.nombre}`);
    await this.esperarEnter();
  }

  async seleccionarGrupos() {
    const spinner = ora('Obteniendo grupos...').start();
    const grupos = await whatsappClient.obtenerGrupos();
    spinner.stop();

    const gruposEscribibles = grupos.filter(g => g.puedoEscribir);

    if (gruposEscribibles.length === 0) {
      log.warn('No se encontraron grupos donde puedas escribir.');
      await this.esperarEnter();
      return;
    }

    const { gruposIds } = await inquirer.prompt([{
      type: 'checkbox',
      name: 'gruposIds',
      message: 'Selecciona los grupos destino:',
      choices: gruposEscribibles.map(g => ({ name: `${g.nombre} (${g.participantes} part.)`, value: g.id })),
      pageSize: 15
    }]);

    reenvioManager.config.gruposDestino = gruposEscribibles
      .filter(g => gruposIds.includes(g.id))
      .map(g => ({ id: g.id, nombre: g.nombre }));

    reenvioManager.guardarConfiguracion();
    log.success(`${gruposIds.length} grupos seleccionados.`);
    await this.esperarEnter();
  }

  async mostrarGruposInfo() {
    const spinner = ora('Obteniendo información de grupos...').start();
    const grupos = await whatsappClient.obtenerGrupos();
    spinner.stop();

    const table = new Table({
      head: ['Nombre', 'Participantes', 'Puedes Escribir', 'Solo Admins'],
      style: { head: ['cyan'] }
    });

    grupos.forEach(g => {
      table.push([
        g.nombre,
        g.participantes,
        g.puedoEscribir ? chalk.green('Sí') : chalk.red('No'),
        g.soloAdmins ? chalk.yellow('Sí') : 'No'
      ]);
    });

    console.log(table.toString());
  }

  mostrarEstadisticas() {
    log.separador('ESTADÍSTICAS GLOBALES');
    const stats = estadisticas.obtenerEstadisticas();

    const table = new Table();
    table.push(
      { 'Mensajes Recibidos': stats.mensajesRecibidos },
      { 'Mensajes Enviados': stats.mensajesEnviados },
      { 'Reenvíos Exitosos': stats.reenviosExitosos },
      { 'Errores': stats.errores }
    );
    console.log(table.toString());
  }

  async esperarEnter() {
    await inquirer.prompt([{
      type: 'input',
      name: 'enter',
      message: 'Presiona Enter para continuar...'
    }]);
  }
}

export const menuInteractiva = new MenuInteractiva();
