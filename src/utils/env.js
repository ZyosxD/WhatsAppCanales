import dotenv from 'dotenv';

dotenv.config();

export const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE,
    silencioInicio: process.env.SILENCIO_INICIO || null,
    silencioFin: process.env.SILENCIO_FIN || null,
  },
  admin: {
    numero: process.env.ADMIN_NUMERO,
    nombre: process.env.ADMIN_NOMBRE || 'Admin',
  },
  reporte: {
    hora: process.env.HORA_REPORTE || '22',
    minuto: process.env.MINUTO_REPORTE || '0',
  },
  general: {
    nodeEnv: process.env.NODE_ENV || 'development',
    prefijo: process.env.PREFIJO_COMANDO || '!',
  }
};

export function validarConfiguracion() {
  const errores = [];

  if (!ENV.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada (es obligatoria)');
  }

  if (!ENV.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado (recomendado)');
  }

  return {
    valido: !errores.some(e => e.startsWith('❌')),
    errores,
  };
}
