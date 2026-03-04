import dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE,
    horaReporte: parseInt(process.env.HORA_REPORTE || '22'),
    minutoReporte: parseInt(process.env.MINUTO_REPORTE || '0')
  },
  admin: {
    numero: process.env.ADMIN_NUMERO,
    nombre: process.env.ADMIN_NOMBRE || 'Admin'
  },
  silencio: {
    inicio: parseInt(process.env.SILENCIO_INICIO || '0'),
    fin: parseInt(process.env.SILENCIO_FIN || '0')
  },
  env: process.env.NODE_ENV || 'development',
  prefijo: process.env.PREFIJO_COMANDO || '!'
};

export function validarConfiguracion(config = ENV) {
  const errores = [];

  if (!config.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada');
  }

  if (!config.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado');
  }

  return {
    valido: !errores.some(e => e.startsWith('❌')),
    errores,
  };
}
