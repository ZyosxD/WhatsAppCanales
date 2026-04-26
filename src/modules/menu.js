import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import { whatsappClient } from './whatsappClient.js';
import { reenvioManager } from './reenvio.js';
import { controlHumano } from './controlHumano.js';
import { formulariosLeads } from './formulariosLeads.js';
import { reportes } from './reportes.js';
import { estadisticas } from './estadisticas.js';
import fs from 'fs';
import path from 'path';

class MenuInteractvo {
  async mostrarMenuPrincipal() {
    console.log('');
    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Seleccione una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Seleccionar canal origen', value: 'canal' },
          { name: '👥 Seleccionar grupos destino', value: 'grupos' },
          { name: '▶️  Iniciar/Detener reenvío', value: 'toggle_reenvio' },
          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '🎛️  Control humano / Pausas', value: 'control' },
          { name: '📝 Formularios / Leads', value: 'leads' },
          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📊 Ver estadísticas', value: 'stats' },
          { name: '📨 Enviar reporte ahora', value: 'reporte' },
          new inquirer.Separator(),
          { name: '❌ Salir', value: 'salir' },
        ],
      },
    ]);

    switch (opcion) {
      case 'canal':
        await this.seleccionarCanal();
        break;
      case 'grupos':
        await this.seleccionarGrupos();
        break;
      case 'toggle_reenvio':
        reenvioManager.toggleActivo(!reenvioManager.config.activo);
        console.log(chalk.green(`Reenvío ${reenvioManager.config.activo ? 'ACTIVADO' : 'DESACTIVADO'}`));
        break;
      case 'control':
        await this.menuControlHumano();
        break;
      case 'leads':
        await this.menuLeads();
        break;
      case 'stats':
        console.log(estadisticas.obtenerResumen());
        break;
      case 'reporte':
        await reportes.enviarReporte();
        break;
      case 'salir':
        console.clear();
        return; // Break loop
    }

    // Loop
    await this.mostrarMenuPrincipal();
  }

  async seleccionarCanal() {
      const spinner = ora('Obteniendo canales...').start();
      const canales = await whatsappClient.obtenerCanales();
      spinner.stop();

      if (canales.length === 0) {
          console.log(chalk.yellow('No se encontraron canales.'));
          return;
      }

      const { canal } = await inquirer.prompt([{
          type: 'list',
          name: 'canal',
          message: 'Selecciona el canal de origen:',
          choices: canales.map(c => ({ name: c.nombre, value: c }))
      }]);

      reenvioManager.setCanalOrigen(canal.id, canal.nombre);
      console.log(chalk.green(`Canal origen configurado: ${canal.nombre}`));
  }

  async seleccionarGrupos() {
      const spinner = ora('Obteniendo grupos...').start();
      const grupos = await whatsappClient.obtenerGrupos();
      spinner.stop();

      const gruposEscribibles = grupos.filter(g => g.puedoEscribir);
      if (gruposEscribibles.length === 0) {
          console.log(chalk.yellow('No hay grupos en los que puedas escribir.'));
          return;
      }

      const preseleccionados = reenvioManager.config.gruposDestino.map(g => g.id);

      const { seleccionados } = await inquirer.prompt([{
          type: 'checkbox',
          name: 'seleccionados',
          message: 'Selecciona los grupos destino:',
          choices: gruposEscribibles.map(g => ({
              name: `${g.nombre} (${g.participantes} part.)`,
              value: { id: g.id, nombre: g.nombre },
              checked: preseleccionados.includes(g.id)
          })),
          loop: false
      }]);

      reenvioManager.setGruposDestino(seleccionados);
      console.log(chalk.green(`Configurados ${seleccionados.length} grupos destino.`));
  }

  async menuControlHumano() {
      const enPausa = controlHumano.listarContactosEnPausa();
      const numPausados = enPausa.length;

      const { opcion } = await inquirer.prompt([{
          type: 'list',
          name: 'opcion',
          message: `Control Humano (${numPausados} pausados):`,
          choices: [
              { name: '📋 Ver contactos en pausa', value: 'ver' },
              { name: '▶️  Reactivar contacto', value: 'reactivar' },
              { name: '⏱️  Cambiar días de pausa', value: 'dias' },
              { name: '🔔 Toggle notificación instantánea', value: 'toggle_notif' },
              { name: 'Volver', value: 'volver' }
          ]
      }]);

      if (opcion === 'ver') {
          console.log(enPausa);
      } else if (opcion === 'reactivar' && numPausados > 0) {
          const { id } = await inquirer.prompt([{
              type: 'list',
              name: 'id',
              message: 'Selecciona contacto a reactivar:',
              choices: enPausa.map(c => ({ name: `${c.nombre} (${c.telefono}) - ${c.motivo}`, value: c.oderId }))
          }]);
          await controlHumano.reactivarContacto(id);
      } else if (opcion === 'dias') {
          const { dias } = await inquirer.prompt([{
              type: 'number',
              name: 'dias',
              message: 'Días por defecto de pausa:',
              default: controlHumano.data.config.diasPausaDefault
          }]);
          controlHumano.setDiasPausa(dias);
      } else if (opcion === 'toggle_notif') {
          const act = !controlHumano.data.config.notificarInstantaneo;
          controlHumano.setNotificacionInstantanea(act);
          console.log(chalk.green(`Notificaciones ${act ? 'ACTIVADAS' : 'DESACTIVADAS'}`));
      }
  }

  async menuLeads() {
      const leads = formulariosLeads.leads;

      const { opcion } = await inquirer.prompt([{
          type: 'list',
          name: 'opcion',
          message: `Leads (${leads.length} totales):`,
          choices: [
              { name: '📋 Ver leads capturados', value: 'ver' },
              { name: '📤 Exportar leads (CSV)', value: 'exportar' },
              { name: 'Volver', value: 'volver' }
          ]
      }]);

      if (opcion === 'ver') {
          console.log(leads.map(l => ({
              nombre: l.contacto.nombre,
              form: l.formulario,
              fecha: l.fechaCaptura,
              datos: l.datos
          })));
      } else if (opcion === 'exportar') {
          if (leads.length === 0) {
              console.log(chalk.yellow('No hay leads para exportar.'));
              return;
          }

          let csv = 'ID,Formulario,Fecha,Nombre,Telefono,DatosExtra\n';
          for (const l of leads) {
              const extra = Object.entries(l.datos)
                  .filter(([k]) => k !== 'nombre' && k !== 'telefono')
                  .map(([k,v]) => `${k}:${v}`).join(';');
              csv += `${l.id},${l.formulario},${l.fechaCaptura},${l.contacto.nombre},${l.contacto.numero},${extra}\n`;
          }

          const expPath = path.join(process.cwd(), 'leads_export.csv');
          fs.writeFileSync(expPath, csv);
          console.log(chalk.green(`Leads exportados a ${expPath}`));
      }
  }

}

export const menu = new MenuInteractvo();
