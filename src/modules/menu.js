import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import Table from 'cli-table3';
import whatsappClient from './whatsappClient.js';
import reenvioManager from './reenvio.js';
import controlHumano from './controlHumano.js';
import formulariosLeads from './formulariosLeads.js';
import reportes from './reportes.js';
import log from '../utils/logger.js';
import estadisticas from './estadisticas.js';

class Menu {
    async mostrarMenuPrincipal() {
        let continuar = true;

        while(continuar) {
            console.clear();
            log.banner();

            const opciones = [
                new inquirer.Separator('─── REENVÍO DE CANALES ───'),
                { name: '📺 Seleccionar canal origen', value: 'canal' },
                { name: '👥 Seleccionar grupos destino', value: 'grupos' },
                { name: `▶️  ${reenvioManager.config.activo ? 'Detener' : 'Iniciar'} reenvío`, value: 'toggle_reenvio' },

                new inquirer.Separator('─── AUTOMATIZACIÓN ───'),
                { name: '📅 Mensajes programados', value: 'mensajes_prog' },
                { name: '🎛️  Control humano / Pausas', value: 'control_humano' },
                { name: '📝 Formularios / Leads', value: 'formularios' },

                new inquirer.Separator('─── INFORMACIÓN ───'),
                { name: '📊 Ver estadísticas', value: 'stats' },
                { name: '📨 Enviar reporte ahora', value: 'reporte' },

                new inquirer.Separator(),
                { name: '❌ Salir', value: 'salir' }
            ];

            const { seleccion } = await inquirer.prompt([
                {
                    type: 'list',
                    name: 'seleccion',
                    message: 'Seleccione una opción:',
                    choices: opciones,
                    pageSize: 15
                }
            ]);

            switch (seleccion) {
                case 'canal':
                    await this.seleccionarCanal();
                    break;
                case 'grupos':
                    await this.seleccionarGrupos();
                    break;
                case 'toggle_reenvio':
                    const activo = reenvioManager.toggleActivo();
                    log.success(`Reenvío ${activo ? 'ACTIVADO' : 'DESACTIVADO'}`);
                    await this.pausar();
                    break;
                case 'mensajes_prog':
                    console.log(chalk.yellow('Módulo de Mensajes Programados (Ver logs)'));
                    await this.pausar();
                    break;
                case 'control_humano':
                    await this.menuControlHumano();
                    break;
                case 'formularios':
                    await this.menuFormularios();
                    break;
                case 'stats':
                    this.mostrarEstadisticas();
                    await this.pausar();
                    break;
                case 'reporte':
                    const spinner = ora('Enviando reporte...').start();
                    await reportes.enviarReporte();
                    spinner.succeed('Reporte enviado');
                    await this.pausar();
                    break;
                case 'salir':
                    continuar = false;
                    console.clear();
                    log.info('Menú interactivo cerrado. El bot sigue funcionando en segundo plano.');
                    break;
            }
        }
    }

    async menuControlHumano() {
        const opciones = [
            { name: '📋 Ver contactos en pausa', value: 'ver' },
            { name: '▶️  Reactivar contacto', value: 'reactivar' },
            { name: '⬅️  Volver al menú principal', value: 'volver' }
        ];

        const { seleccion } = await inquirer.prompt([
            {
                type: 'list',
                name: 'seleccion',
                message: 'Opciones de Control Humano:',
                choices: opciones
            }
        ]);

        switch (seleccion) {
            case 'ver':
                const tabla = new Table({
                    head: ['Teléfono', 'Nombre', 'Motivo', 'Hasta'],
                    style: { head: ['cyan'] }
                });

                for (const [id, pausa] of Object.entries(controlHumano.contactosEnPausa)) {
                    tabla.push([
                        id.replace('@c.us', ''),
                        pausa.nombre || 'N/A',
                        pausa.motivo || 'N/A',
                        new Date(pausa.hasta).toLocaleDateString()
                    ]);
                }

                console.log(tabla.length > 0 ? tabla.toString() : chalk.yellow('No hay contactos en pausa actualmente.'));
                await this.pausar();
                break;

            case 'reactivar':
                const choices = Object.entries(controlHumano.contactosEnPausa).map(([id, p]) => ({
                    name: `${p.nombre} (${id.replace('@c.us', '')}) - Hasta: ${new Date(p.hasta).toLocaleDateString()}`,
                    value: id
                }));

                if (choices.length === 0) {
                    console.log(chalk.yellow('No hay contactos para reactivar.'));
                    await this.pausar();
                    return;
                }

                choices.push(new inquirer.Separator(), { name: 'Cancelar', value: 'cancelar' });

                const { reactivarId } = await inquirer.prompt([{
                    type: 'list',
                    name: 'reactivarId',
                    message: 'Seleccione contacto a reactivar:',
                    choices
                }]);

                if (reactivarId !== 'cancelar') {
                    delete controlHumano.contactosEnPausa[reactivarId];
                    controlHumano.guardarDatos();
                    log.success('Contacto reactivado exitosamente.');
                    await this.pausar();
                }
                break;
        }
    }

    async menuFormularios() {
        const { seleccion } = await inquirer.prompt([
            {
                type: 'list',
                name: 'seleccion',
                message: 'Opciones de Formularios:',
                choices: [
                    { name: '📋 Ver leads capturados', value: 'ver' },
                    { name: '⬅️  Volver', value: 'volver' }
                ]
            }
        ]);

        if (seleccion === 'ver') {
             const tabla = new Table({
                head: ['Fecha', 'Formulario', 'Nombre', 'Teléfono'],
                style: { head: ['green'] }
            });

            formulariosLeads.leads.slice(-10).forEach(lead => { // Show last 10
                tabla.push([
                    new Date(lead.fechaCaptura).toLocaleDateString(),
                    lead.formulario,
                    lead.contacto.nombre,
                    lead.contacto.numero
                ]);
            });

            console.log(tabla.length > 0 ? tabla.toString() : chalk.yellow('No hay leads capturados.'));
            await this.pausar();
        }
    }

    async seleccionarCanal() {
        const spinner = ora('Obteniendo canales...').start();
        const canales = await whatsappClient.obtenerCanales();
        spinner.stop();

        if (canales.length === 0) {
            log.warn('No se encontraron canales.');
            await this.pausar();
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

        const canal = canales.find(c => c.id._serialized === canalId);
        reenvioManager.setConfig(canalId, canal.name, reenvioManager.config.gruposDestino);
        log.success(`Canal seleccionado: ${canal.name}`);
        await this.pausar();
    }

    async seleccionarGrupos() {
        const spinner = ora('Obteniendo grupos...').start();
        const grupos = await whatsappClient.obtenerGrupos();
        spinner.stop();

        const gruposEscritura = grupos.filter(g => g.puedoEscribir);

        if (gruposEscritura.length === 0) {
            log.warn('No hay grupos en los que puedas escribir.');
            await this.pausar();
            return;
        }

        const { gruposSeleccionados } = await inquirer.prompt([
            {
                type: 'checkbox',
                name: 'gruposSeleccionados',
                message: 'Selecciona los grupos destino:',
                choices: gruposEscritura.map(g => ({ name: g.nombre, value: { id: g.id, nombre: g.nombre } }))
            }
        ]);

        reenvioManager.setConfig(
            reenvioManager.config.canalOrigenId,
            reenvioManager.config.canalOrigenNombre,
            gruposSeleccionados
        );
        log.success(`${gruposSeleccionados.length} grupos seleccionados.`);
        await this.pausar();
    }

    mostrarEstadisticas() {
        const stats = estadisticas.datos;
        const tabla = new Table({
            head: ['Métrica', 'Valor'],
            style: { head: ['cyan'] }
        });

        tabla.push(
            ['Mensajes Recibidos', stats.mensajesRecibidos],
            ['Mensajes Enviados', stats.mensajesEnviados],
            ['Reenvíos Exitosos', stats.reenviosExitosos],
            ['Errores', stats.errores],
            ['Leads Capturados', formulariosLeads.leads.length]
        );
        console.log(tabla.toString());
    }

    async pausar() {
        await inquirer.prompt([{ type: 'input', name: 'enter', message: 'Presiona ENTER para continuar...' }]);
    }
}

export default new Menu();