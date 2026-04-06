import dotenv from 'dotenv';
import fs from 'fs';

// Cargar variables de entorno
if (fs.existsSync('.env')) {
    dotenv.config();
}

const ENV = {
    horarios: {
        timezone: process.env.TIMEZONE,
        silencioInicio: process.env.SILENCIO_INICIO,
        silencioFin: process.env.SILENCIO_FIN
    },
    admin: {
        numero: process.env.ADMIN_NUMERO,
        nombre: process.env.ADMIN_NOMBRE
    },
    reporte: {
        hora: process.env.HORA_REPORTE,
        minuto: process.env.MINUTO_REPORTE
    },
    nodeEnv: process.env.NODE_ENV || 'development',
    prefijoComando: process.env.PREFIJO_COMANDO || '!'
};

export function validarConfiguracion() {
    const errores = [];

    if (!ENV.horarios.timezone) {
        errores.push('❌ TIMEZONE no configurada');
    }

    if (!ENV.admin.numero) {
        errores.push('⚠️ ADMIN_NUMERO no configurado');
    }

    return {
        valido: !errores.some(e => e.startsWith('❌')),
        errores
    };
}

export default ENV;
