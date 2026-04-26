import dotenv from 'dotenv';

dotenv.config();

export const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE || '',
  },
  admin: {
    numero: process.env.ADMIN_NUMERO || '',
    nombre: process.env.ADMIN_NOMBRE || '',
  },
  reportes: {
    hora: parseInt(process.env.HORA_REPORTE || '22', 10),
    minuto: parseInt(process.env.MINUTO_REPORTE || '0', 10),
  },
  bot: {
    prefix: process.env.PREFIJO_COMANDO || '!',
    env: process.env.NODE_ENV || 'development'
  }
};

export function validarConfiguracion() {
  const errores = [];

  if (!ENV.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada en el archivo .env');
  }

  if (!ENV.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado en el archivo .env');
  }

  return {
    valido: !errores.some((e) => e.startsWith('❌')),
    errores,
  };
}
