import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE,
    silencioInicio: process.env.SILENCIO_INICIO,
    silencioFin: process.env.SILENCIO_FIN,
    horaReporte: process.env.HORA_REPORTE || '22',
    minutoReporte: process.env.MINUTO_REPORTE || '0'
  },
  admin: {
    numero: process.env.ADMIN_NUMERO,
    nombre: process.env.ADMIN_NOMBRE || 'Admin'
  },
  app: {
    env: process.env.NODE_ENV || 'development',
    prefijo: process.env.PREFIJO_COMANDO || '!'
  }
};

export function validarConfiguracion() {
  const errores = [];

  if (!ENV.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada (Obligatorio)');
  }

  if (!ENV.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado (Requerido para alertas)');
  }

  return {
    valido: !errores.some(e => e.startsWith('❌')),
    errores,
  };
}
