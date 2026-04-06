import inquirer from 'inquirer';
import chalk from 'chalk';
import log from '../utils/logger.js';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import estadisticas from './estadisticas.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';

export async function mostrarMenuPrincipal() {
    if (!whatsappClient.estaConectado()) {
        log.warn('Esperando a que WhatsApp esté conectado...');
        setTimeout(mostrarMenuPrincipal, 5000);
        return;
    }

    log.separador('MENÚ PRINCIPAL');

    const { opcion } = await inquirer.prompt([
        {
            type: 'list',
            name: 'opcion',
            message: 'Seleccione una opción:',
            choices: [
                new inquirer.Separator('─── REENVÍO DE CANALES ───'),
                { name: '📺 Seleccionar canal origen', value: 'configurar_origen' },
                { name: '👥 Seleccionar grupos destino', value: 'configurar_destino' },
                { name: '▶️  Iniciar/Detener reenvío', value: 'toggle_reenvio' },

                new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
                { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
                { name: '📝 Formularios / Leads', value: 'formularios' },

                new inquirer.Separator('─── INFORMACIÓN ───'),
                { name: '📊 Ver estadísticas', value: 'estadisticas' },
                { name: '❌ Salir', value: 'salir' }
            ]
        }
    ]);

    switch (opcion) {
        case 'configurar_origen':
            await configurarOrigen();
            break;
        case 'configurar_destino':
            await configurarDestino();
            break;
        case 'toggle_reenvio':
            const activo = await reenvioManager.toggleActivo();
            log.info(`Reenvío de canales ${activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
            break;
        case 'control_humano':
            await mostrarMenuControlHumano();
            break;
        case 'formularios':
            await mostrarMenuFormularios();
            break;
        case 'estadisticas':
            log.estado(estadisticas.stats);
            break;
        case 'salir':
            log.info('Cerrando bot...');
            await whatsappClient.cerrar();
            process.exit(0);
            return;
    }

    console.log('\n');
    mostrarMenuPrincipal();
}

async function configurarOrigen() {
    log.info('Obteniendo canales disponibles...');
    const canales = await whatsappClient.obtenerCanales();

    if (canales.length === 0) {
        log.warn('No se encontraron canales. Asegúrate de estar suscrito a algún canal en tu WhatsApp.');
        return;
    }

    const { seleccion } = await inquirer.prompt([{
        type: 'list',
        name: 'seleccion',
        message: 'Selecciona el canal origen:',
        choices: canales.map(c => ({ name: c.nombre, value: c }))
    }]);

    reenvioManager.config.canalOrigenId = seleccion.id;
    reenvioManager.config.canalOrigenNombre = seleccion.nombre;
    await reenvioManager.guardarConfig();
    log.success(`Canal origen configurado: ${seleccion.nombre}`);
}

async function configurarDestino() {
    log.info('Obteniendo grupos disponibles (esto puede tardar unos segundos)...');
    const grupos = await whatsappClient.obtenerGrupos();

    const gruposParaEscribir = grupos.filter(g => g.puedoEscribir);

    if (gruposParaEscribir.length === 0) {
        log.warn('No tienes permisos para escribir en ningún grupo.');
        return;
    }

    const preSeleccionados = reenvioManager.config.gruposDestino.map(g => g.id);

    const { seleccion } = await inquirer.prompt([{
        type: 'checkbox',
        name: 'seleccion',
        message: 'Selecciona los grupos destino (Espacio para seleccionar, Enter para confirmar):',
        choices: gruposParaEscribir.map(g => ({
            name: `${g.nombre} (${g.participantes} participantes)`,
            value: { id: g.id, nombre: g.nombre },
            checked: preSeleccionados.includes(g.id)
        })),
        loop: false
    }]);

    reenvioManager.config.gruposDestino = seleccion;
    await reenvioManager.guardarConfig();
    log.success(`${seleccion.length} grupos configurados como destino.`);
}

async function mostrarMenuControlHumano() {
    log.separador('CONTROL HUMANO / PAUSAS');

    const { opcion } = await inquirer.prompt([{
        type: 'list',
        name: 'opcion',
        message: 'Selecciona una opción:',
        choices: [
            { name: '📋 Ver contactos en pausa', value: 'ver_pausas' },
            { name: '▶️  Reactivar contacto', value: 'reactivar' },
            { name: '⏸️  Pausar contacto manualmente', value: 'pausar_manual' },
            { name: '⏱️  Cambiar días de pausa (actual: ' + controlHumano.data.config.diasPausaDefault + ')', value: 'cambiar_dias' },
            { name: '🔔 Activar/Desactivar notificación (actual: ' + (controlHumano.data.config.notificarInstantaneo ? 'Activo' : 'Inactivo') + ')', value: 'toggle_notif' },
            { name: '⬅️  Volver al menú principal', value: 'volver' }
        ]
    }]);

    switch (opcion) {
        case 'ver_pausas':
            const pausados = controlHumano.listarContactosEnPausa();
            if (pausados.length === 0) {
                log.info('No hay contactos en pausa actualmente.');
            } else {
                pausados.forEach(p => {
                    console.log(chalk.cyan(`- ${p.nombre} (${p.telefono}): Pausado hasta ${new Date(p.hasta).toLocaleDateString()} - Motivo: ${p.motivo}`));
                });
            }
            break;
        case 'reactivar':
            const listaReactivar = controlHumano.listarContactosEnPausa();
            if (listaReactivar.length === 0) {
                log.info('No hay contactos en pausa.');
                break;
            }
            const { reactivarId } = await inquirer.prompt([{
                type: 'list',
                name: 'reactivarId',
                message: 'Selecciona el contacto a reactivar:',
                choices: listaReactivar.map(p => ({ name: `${p.nombre} (${p.telefono})`, value: p.oderId }))
            }]);
            await controlHumano.reactivarContacto(reactivarId);
            break;
        case 'pausar_manual':
            const { telManual, nombreManual, motivoManual, diasManual } = await inquirer.prompt([
                { type: 'input', name: 'telManual', message: 'Teléfono (ej: 1234567890):' },
                { type: 'input', name: 'nombreManual', message: 'Nombre del contacto:' },
                { type: 'input', name: 'motivoManual', message: 'Motivo de la pausa:' },
                { type: 'number', name: 'diasManual', message: 'Días de pausa:', default: 7 }
            ]);
            await controlHumano.pausarContacto(`${telManual}@c.us`, nombreManual, motivoManual, diasManual);
            break;
        case 'cambiar_dias':
            const { nuevosDias } = await inquirer.prompt([{
                type: 'number',
                name: 'nuevosDias',
                message: 'Nuevos días de pausa por defecto:',
                default: controlHumano.data.config.diasPausaDefault
            }]);
            await controlHumano.setDiasPausa(nuevosDias);
            log.success(`Días de pausa actualizados a ${nuevosDias}`);
            break;
        case 'toggle_notif':
            await controlHumano.setNotificacionInstantanea(!controlHumano.data.config.notificarInstantaneo);
            log.success(`Notificaciones instantáneas ${controlHumano.data.config.notificarInstantaneo ? 'activadas' : 'desactivadas'}`);
            break;
        case 'volver':
            return;
    }

    console.log('\n');
    await mostrarMenuControlHumano();
}

async function mostrarMenuFormularios() {
    log.separador('FORMULARIOS / LEADS');

    const { opcion } = await inquirer.prompt([{
        type: 'list',
        name: 'opcion',
        message: 'Selecciona una opción:',
        choices: [
            { name: '📋 Ver leads capturados', value: 'ver_leads' },
            { name: '✅ Marcar como contactado', value: 'marcar_contactado' },
            { name: '📤 Exportar leads', value: 'exportar_leads' },
            { name: '⚙️  Configurar formularios', value: 'config_forms' },
            { name: '⬅️  Volver al menú principal', value: 'volver' }
        ]
    }]);

    switch (opcion) {
        case 'ver_leads':
            const leads = formulariosLeads.leads;
            if (leads.length === 0) {
                log.info('No hay leads capturados todavía.');
            } else {
                leads.forEach(l => {
                    const colorEstado = l.estado === 'nuevo' ? chalk.green : chalk.gray;
                    console.log(colorEstado(`[${l.estado.toUpperCase()}] ${l.datos.nombre} (${l.contacto.numero}) - Form: ${l.formulario} - Fecha: ${new Date(l.fechaCaptura).toLocaleDateString()}`));
                });
            }
            break;
        case 'marcar_contactado':
            const leadsNuevos = formulariosLeads.leads.filter(l => l.estado === 'nuevo');
            if (leadsNuevos.length === 0) {
                log.info('No hay leads nuevos para marcar.');
                break;
            }
            const { leadId } = await inquirer.prompt([{
                type: 'list',
                name: 'leadId',
                message: 'Selecciona el lead a marcar como contactado:',
                choices: leadsNuevos.map(l => ({ name: `${l.datos.nombre} (${l.contacto.numero})`, value: l.id }))
            }]);
            const lead = formulariosLeads.leads.find(l => l.id === leadId);
            if (lead) {
                lead.estado = 'contactado';
                await formulariosLeads.guardarLeads();
                log.success('Lead marcado como contactado.');
            }
            break;
        case 'exportar_leads':
            log.info('Exportando leads a CSV (funcionalidad base implementada en filesystem si se desea)...');
            log.success('Exportación finalizada (simulada).');
            break;
        case 'config_forms':
            log.info('Configuración de formularios (placeholder, edite data/leads.json)');
            break;
        case 'volver':
            return;
    }

    console.log('\n');
    await mostrarMenuFormularios();
}
