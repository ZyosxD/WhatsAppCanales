import fs from 'fs';
import path from 'path';
import log from '../utils/logger.js';

class RespuestasAutomaticas {
    constructor() {
        this.configFile = path.resolve('data/respuestas.json');
        this.data = {
            activo: true,
            palabrasActivacion: ['hola', 'menu', 'info', 'buenos dias'],
            cooldownMinutos: 2,
            menuPrincipal: {
                saludo: "¡Hola! 👋 Bienvenido a *[Empresa]*",
                opciones: [
                    { numero: 1, texto: "📋 Información", respuesta: "Aquí tienes nuestra información..." },
                    { numero: 2, texto: "💰 Precios", respuesta: "Nuestros precios son..." },
                    { numero: 3, texto: "📍 Ubicación", respuesta: "Estamos ubicados en..." },
                    { numero: 4, texto: "📞 Contacto", respuesta: "Puedes contactarnos al..." }
                ]
            },
            deteccionAutomatica: {
                migracion: ["visa", "papeles", "migra", "indocumentado"],
                abogados: ["abogado", "legal", "demanda"],
                accidente: ["accidente", "choque", "lesion"]
            },
            directorio: {
                migracion: [
                    { nombre: "Abogado X", telefono: "123", especialidad: "Visas" }
                ]
            }
        };
        this.cargarDatos();
    }

    async cargarDatos() {
        try {
            if (fs.existsSync(this.configFile)) {
                const dataStr = await fs.promises.readFile(this.configFile, 'utf-8');
                this.data = JSON.parse(dataStr);
            } else {
                if (!fs.existsSync(path.dirname(this.configFile))) {
                    await fs.promises.mkdir(path.dirname(this.configFile), { recursive: true });
                }
                await fs.promises.writeFile(this.configFile, JSON.stringify(this.data, null, 2), 'utf-8');
            }
        } catch (error) {
            log.error('Error al cargar respuestas automaticas', error);
        }
    }

    debeResponder(texto) {
        if (!this.data.activo || typeof texto !== 'string') return false;
        const txt = texto.toLowerCase();

        // Is keyword?
        const isKeyword = this.data.palabrasActivacion.some(p => txt === p || txt.includes(` ${p} `) || txt.startsWith(`${p} `) || txt.endsWith(` ${p}`));

        // Or is number from menu?
        const isMenuNumber = !isNaN(Number(txt.trim())) && this.data.menuPrincipal.opciones.some(o => o.numero === Number(txt.trim()));

        return isKeyword || isMenuNumber;
    }

    procesarMensaje(texto) {
        if (typeof texto !== 'string') return null;
        const num = Number(texto.trim());

        if (!isNaN(num)) {
            const opcion = this.data.menuPrincipal.opciones.find(o => o.numero === num);
            if (opcion) {
                return opcion.respuesta;
            }
        }

        // Show main menu
        let response = `${this.data.menuPrincipal.saludo}\n\n`;
        this.data.menuPrincipal.opciones.forEach(o => {
            response += `${o.numero}. ${o.texto}\n`;
        });
        return response;
    }
}

const respuestasAutomaticas = new RespuestasAutomaticas();
export default respuestasAutomaticas;
