import inquirer from 'inquirer';
import { log } from '../utils/logger.js';
import { reenvioManager } from './reenvio.js';
import { whatsappClient } from './whatsappClient.js';
import { controlHumano } from './controlHumano.js';
import { formulariosLeads } from './formulariosLeads.js';
import { estadisticas } from './estadisticas.js';
import { reportes } from './reportes.js';

class MenuInteractiva {
  constructor() {
    this.activo = true;
  }

  async mostrarMenuPrincipal() {
    console.clear();
    log.banner();
    log.separador('MENÚ PRINCIPAL');

    const statusReenvio = reenvioManager.config.activo ? '✅ ACTIVO' : '❌ INACTIVO';

    const { opcion } = await inquirer.prompt([
      {
        type: 'list',
        name: 'opcion',
        message: 'Seleccione una opción:',
        choices: [
          new inquirer.Separator('─── REENVÍO DE CANALES ───'),
          { name: '📺 Configurar canal origen', value: 'config_origen' },
          { name: '👥 Configurar grupos destino', value: 'config_destino' },
          { name: `▶️ Iniciar/Detener reenvío (${statusReenvio})`, value: 'toggle_reenvio' },

          new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
          { name: '🎛️ Control humano / Pausas', value: 'control_humano' },
          { name: '📝 Ver Leads Capturados', value: 'ver_leads' },

          new inquirer.Separator('─── INFORMACIÓN ───'),
          { name: '📱 Ver todos los grupos', value: 'ver_grupos' },
          { name: '📊 Ver estadísticas', value: 'ver_stats' },
          { name: '🔄 Ver estado del sistema', value: 'ver_estado' },
          { name: '📨 Enviar reporte ahora', value: 'enviar_reporte' },

          new inquirer.Separator(''),
          { name: '❌ Salir del menú (mantiene el bot corriendo en background)', value: 'salir' }
        ]
      }
    ]);

    await this.procesarOpcion(opcion);
  }

  async procesarOpcion(opcion) {
    try {
      switch (opcion) {
        case 'config_origen':
          await this.configurarOrigen();
          break;
        case 'config_destino':
          await this.configurarDestino();
          break;
        case 'toggle_reenvio':
          const newState = await reenvioManager.toggleActivo();
          log.success(`Reenvío cambiado a: ${newState ? 'ACTIVO' : 'INACTIVO'}`);
          await new Promise(r => setTimeout(r, 1500));
          break;
        case 'control_humano':
          await this.menuControlHumano();
          break;
        case 'ver_leads':
          await this.verLeads();
          break;
        case 'ver_grupos':
          await this.verGrupos();
          break;
        case 'ver_stats':
          await this.verEstadisticas();
          break;
        case 'ver_estado':
          await this.verEstadoSistema();
          break;
        case 'enviar_reporte':
          log.info('Generando y enviando reporte...');
          await reportes.enviarReporteDiario();
          await new Promise(r => setTimeout(r, 2000));
          break;
        case 'salir':
          log.info('Saliendo de la interfaz CLI. El bot seguirá procesando mensajes en segundo plano.');
          return; // Simply return to end the loop without killing the process
      }
    } catch (error) {
      log.error('Error en menú', error);
      await new Promise(r => setTimeout(r, 2000));
    }

    if (opcion !== 'salir') {
      await this.mostrarMenuPrincipal();
    }
  }

  async configurarOrigen() {
    const canales = await whatsappClient.obtenerCanales();
    if (canales.length === 0) {
      log.warn('No se encontraron canales. Asegúrate de seguir algún canal (Newsletter).');
      await new Promise(r => setTimeout(r, 2000));
      return;
    }

    const { canal } = await inquirer.prompt([{
      type: 'list',
      name: 'canal',
      message: 'Seleccione el canal origen:',
      choices: canales.map(c => ({ name: c.nombre, value: c }))
    }]);

    reenvioManager.config.canalOrigenId = canal.id;
    reenvioManager.config.canalOrigenNombre = canal.nombre;
    await reenvioManager.guardar();
    log.success('Canal origen configurado correctamente.');
    await new Promise(r => setTimeout(r, 1500));
  }

  async configurarDestino() {
    const grupos = await whatsappClient.obtenerGrupos();
    const gruposValidos = grupos.filter(g => g.puedoEscribir);

    if (gruposValidos.length === 0) {
      log.warn('No se encontraron grupos donde puedas escribir.');
      await new Promise(r => setTimeout(r, 2000));
      return;
    }

    const { seleccionados } = await inquirer.prompt([{
      type: 'checkbox',
      name: 'seleccionados',
      message: 'Seleccione los grupos destino:',
      choices: gruposValidos.map(g => ({ name: g.nombre, value: { id: g.id, nombre: g.nombre } }))
    }]);

    reenvioManager.config.gruposDestino = seleccionados;
    await reenvioManager.guardar();
    log.success(`Se configuraron ${seleccionados.length} grupos destino.`);
    await new Promise(r => setTimeout(r, 1500));
  }

  async menuControlHumano() {
    const enPausa = controlHumano.listarContactosEnPausa();
    const { opc } = await inquirer.prompt([{
      type: 'list',
      name: 'opc',
      message: 'Control Humano:',
      choices: [
        { name: `📋 Ver contactos en pausa (${enPausa.length})`, value: 'ver' },
        { name: '▶️ Reactivar contacto', value: 'reactivar' },
        { name: '⬅️ Volver', value: 'volver' }
      ]
    }]);

    if (opc === 'ver') {
      enPausa.forEach(c => log.info(`- ${c.nombre} (${c.telefono}) hasta ${new Date(c.hasta).toLocaleDateString()}`));
      await new Promise(r => setTimeout(r, 3000));
    } else if (opc === 'reactivar') {
      if (enPausa.length === 0) {
         log.info('No hay contactos en pausa.');
         await new Promise(r => setTimeout(r, 1500));
      } else {
         const { num } = await inquirer.prompt([{
            type: 'list',
            name: 'num',
            message: 'Selecciona para reactivar:',
            choices: enPausa.map(c => ({ name: c.nombre, value: c.oderId }))
         }]);
         await controlHumano.reactivarContacto(num);
      }
    }
  }

  async verLeads() {
    log.info(`Hay ${formulariosLeads.leads.length} leads registrados.`);
    if (formulariosLeads.leads.length > 0) {
      log.info(`Último lead: ${formulariosLeads.leads[formulariosLeads.leads.length - 1].contacto.nombre}`);
    }
    await new Promise(r => setTimeout(r, 3000));
  }

  async verGrupos() {
    log.info('Consultando grupos...');
    const grupos = await whatsappClient.obtenerGrupos();
    if (grupos.length === 0) {
        log.warn('No se encontraron grupos.');
    } else {
        grupos.forEach(g => {
            log.info(`- ${g.nombre} (${g.participantes} participantes) [Escribir: ${g.puedoEscribir ? 'Sí' : 'No'}]`);
        });
    }
    await new Promise(r => setTimeout(r, 4000));
  }

  async verEstadisticas() {
    log.separador('ESTADÍSTICAS ACTUALES');
    log.estado({
        'Mensajes Recibidos': estadisticas.datos.mensajesRecibidos,
        'Mensajes Enviados': estadisticas.datos.mensajesEnviados,
        'Reenvíos Exitosos': estadisticas.datos.reenviosExitosos,
        'Errores': estadisticas.datos.errores,
        'Leads Capturados': formulariosLeads.leads.length,
        'Contactos en Pausa': Object.keys(controlHumano.contactosEnPausa).length
    });
    const prompt = await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presiona ENTER para continuar...' }]);
  }

  async verEstadoSistema() {
    log.separador('ESTADO DEL SISTEMA');
    log.estado({
        'WhatsApp Cliente': whatsappClient.estaConectado() ? 'Conectado' : 'Desconectado',
        'Reenvío Automático': reenvioManager.config.activo ? 'Activo' : 'Inactivo',
        'Canal Origen': reenvioManager.config.canalOrigenNombre || 'Ninguno',
        'Grupos Destino': reenvioManager.config.gruposDestino.length,
        'Inicio de Sesión': new Date(estadisticas.datos.sesionInicio).toLocaleString()
    });
    const prompt = await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presiona ENTER para continuar...' }]);
  }
}

export const menuCLI = new MenuInteractiva();
