import inquirer from 'inquirer';
import chalk from 'chalk';
import cliTable from 'cli-table3';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';

class Menu {
  async mostrarMenuPrincipal() {
      console.clear();
      log.banner();

      const { opcion } = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Seleccione una opción:',
              choices: [
                  new inquirer.Separator('─── REENVÍO DE CANALES ───'),
                  { name: '📺 Configurar canal origen', value: 'config_canal' },
                  { name: '👥 Configurar grupos destino', value: 'config_grupos' },
                  { name: `▶️  ${reenvioManager.config.activo ? 'Detener' : 'Iniciar'} reenvío`, value: 'toggle_reenvio' },
                  new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
                  { name: '🎛️  Control humano / Pausas', value: 'menu_control' },
                  { name: '📝 Formularios / Leads', value: 'menu_leads' },
                  new inquirer.Separator('─── SISTEMA ───'),
                  { name: '🔄 Ver estado', value: 'estado' },
                  { name: '❌ Salir', value: 'salir' }
              ]
          }
      ]);

      await this.procesarOpcion(opcion);
  }

  async procesarOpcion(opcion) {
      switch (opcion) {
          case 'config_canal':
              await this.configurarCanal();
              break;
          case 'config_grupos':
              await this.configurarGrupos();
              break;
          case 'toggle_reenvio':
              const estado = reenvioManager.toggleActivo();
              log.success(`Reenvío automático ${estado ? 'ACTIVADO' : 'DESACTIVADO'}`);
              await this.pausaMenu();
              break;
          case 'menu_control':
              await this.mostrarMenuControl();
              break;
          case 'menu_leads':
              await this.mostrarMenuLeads();
              break;
          case 'estado':
              this.mostrarEstado();
              await this.pausaMenu();
              break;
          case 'salir':
              log.info('Saliendo del menú CLI...');
              // Graceful exit instead of process.exit(0)
              return;
      }

      this.mostrarMenuPrincipal();
  }

  async mostrarMenuControl() {
      console.clear();
      log.separador('CONTROL HUMANO / PAUSAS');

      const { opcion } = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Seleccione una opción:',
              choices: [
                  { name: '📋 Ver contactos en pausa', value: 'ver_pausas' },
                  { name: '▶️  Reactivar contacto', value: 'reactivar' },
                  { name: '⏸️  Pausar contacto manualmente', value: 'pausar' },
                  { name: '⬅️  Volver', value: 'volver' }
              ]
          }
      ]);

      if (opcion === 'volver') return;

      if (opcion === 'ver_pausas') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length === 0) {
              log.info('No hay contactos en pausa actualmente.');
          } else {
              const table = new cliTable({ head: ['Nombre', 'Teléfono', 'Motivo', 'Pausa', 'Fin'] });
              pausas.forEach(p => {
                  const fin = new Date(p.hasta).toLocaleDateString();
                  table.push([p.nombre, p.telefono, p.motivo, `${p.diasPausa} días`, fin]);
              });
              console.log(table.toString());
          }
      } else if (opcion === 'reactivar') {
          const pausas = controlHumano.listarContactosEnPausa();
          if (pausas.length === 0) {
              log.info('No hay contactos para reactivar.');
          } else {
              const { idToReactivate } = await inquirer.prompt([
                  {
                      type: 'list',
                      name: 'idToReactivate',
                      message: 'Selecciona contacto a reactivar:',
                      choices: pausas.map(p => ({ name: `${p.nombre} (${p.telefono})`, value: p.oderId }))
                  }
              ]);
              await controlHumano.reactivarContacto(idToReactivate);
          }
      } else if (opcion === 'pausar') {
           const { tel, dias } = await inquirer.prompt([
               { name: 'tel', message: 'Número de teléfono (sin +):' },
               { name: 'dias', type: 'number', message: 'Días de pausa:', default: 7 }
           ]);
           await controlHumano.pausarContacto(`${tel}@c.us`, 'Manual', 'Pausa manual', dias);
      }

      await this.pausaMenu();
      await this.mostrarMenuControl();
  }

  async mostrarMenuLeads() {
      console.clear();
      log.separador('FORMULARIOS Y LEADS');

      const { opcion } = await inquirer.prompt([
          {
              type: 'list',
              name: 'opcion',
              message: 'Seleccione una opción:',
              choices: [
                  { name: '📋 Ver leads capturados', value: 'ver_leads' },
                  { name: '⬅️  Volver', value: 'volver' }
              ]
          }
      ]);

      if (opcion === 'volver') return;

      if (opcion === 'ver_leads') {
          const leads = formulariosLeads.leads;
          if (leads.length === 0) {
              log.info('No hay leads capturados aún.');
          } else {
              const table = new cliTable({ head: ['Fecha', 'Nombre', 'Teléfono', 'Formulario'] });
              leads.forEach(l => {
                  const fecha = new Date(l.fechaCaptura).toLocaleString();
                  table.push([fecha, l.contacto.nombre, l.contacto.numero, l.formulario]);
              });
              console.log(table.toString());
          }
      }

      await this.pausaMenu();
      await this.mostrarMenuLeads();
  }

  async configurarCanal() {
      try {
          const canales = await whatsappClient.obtenerCanales();
          if (canales.length === 0) {
              log.warn('No se encontraron canales. Asegúrate de estar suscrito a al menos uno.');
              await this.pausaMenu();
              return;
          }

          const { canalId } = await inquirer.prompt([
              {
                  type: 'list',
                  name: 'canalId',
                  message: 'Selecciona el canal de origen:',
                  choices: canales.map(c => ({ name: c.name, value: c.id._serialized }))
              }
          ]);

          const canalSeleccionado = canales.find(c => c.id._serialized === canalId);
          reenvioManager.setConfig(canalId, canalSeleccionado.name, reenvioManager.config.gruposDestino);
          log.success(`Canal origen configurado: ${canalSeleccionado.name}`);
      } catch (error) {
          log.error('Error configurando canal', error.message);
      }
      await this.pausaMenu();
  }

  async configurarGrupos() {
      try {
          const grupos = await whatsappClient.obtenerGrupos();
          const gruposEscribibles = grupos.filter(g => g.puedoEscribir);

          if (gruposEscribibles.length === 0) {
              log.warn('No se encontraron grupos donde puedas escribir.');
              await this.pausaMenu();
              return;
          }

          const { gruposSeleccionados } = await inquirer.prompt([
              {
                  type: 'checkbox',
                  name: 'gruposSeleccionados',
                  message: 'Selecciona los grupos destino:',
                  choices: gruposEscribibles.map(g => ({ name: g.nombre, value: { id: g.id, nombre: g.nombre } }))
              }
          ]);

          reenvioManager.setConfig(reenvioManager.config.canalOrigenId, reenvioManager.config.canalOrigenNombre, gruposSeleccionados);
          log.success(`${gruposSeleccionados.length} grupos configurados como destino.`);
      } catch (error) {
          log.error('Error configurando grupos', error.message);
      }
      await this.pausaMenu();
  }

  mostrarEstado() {
      log.separador('ESTADO DEL SISTEMA');
      const info = {
          'Cliente Conectado': whatsappClient.estaConectado() ? 'Sí ✅' : 'No ❌',
          'Reenvío Activo': reenvioManager.config.activo ? 'Sí ✅' : 'No ❌',
          'Canal Origen': reenvioManager.config.canalOrigenNombre || 'No configurado',
          'Grupos Destino': `${reenvioManager.config.gruposDestino.length} grupos`,
          'Contactos en Pausa': controlHumano.listarContactosEnPausa().length,
          'Leads Capturados': formulariosLeads.leads ? formulariosLeads.leads.length : 0
      };

      const table = new cliTable({ head: ['Métrica', 'Valor'] });
      for (const [k, v] of Object.entries(info)) {
          table.push([k, v]);
      }
      console.log(table.toString());
  }

  async pausaMenu() {
      await inquirer.prompt([{ name: 'enter', message: 'Presiona ENTER para continuar...' }]);
  }
}

export default new Menu();
