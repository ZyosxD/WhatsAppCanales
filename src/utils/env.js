import dotenv from 'dotenv';
import log from './logger.js';

dotenv.config();

export const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE || null,
    silencioInicio: process.env.SILENCIO_INICIO || null,
    silencioFin: process.env.SILENCIO_FIN || null,
  },
  admin: {
    numero: process.env.ADMIN_NUMERO || null,
    nombre: process.env.ADMIN_NOMBRE || null,
  },
  sistema: {
    horaReporte: process.env.HORA_REPORTE || '22',
    minutoReporte: process.env.MINUTO_REPORTE || '0',
    entorno: process.env.NODE_ENV || 'development',
    prefijo: process.env.PREFIJO_COMANDO || '!',
  }
};

export function validarConfiguracion() {
  const errores = [];

  if (!ENV.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada en .env (OBLIGATORIO)');
  }

  if (!ENV.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado en .env (RECOMENDADO)');
  }

  return {
    valido: !errores.some(e => e.startsWith('❌')),
    errores,
  };
}
