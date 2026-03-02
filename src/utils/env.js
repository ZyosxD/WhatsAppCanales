import dotenv from 'dotenv';
dotenv.config();

const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE,
    horaReporte: parseInt(process.env.HORA_REPORTE || '22'),
    minutoReporte: parseInt(process.env.MINUTO_REPORTE || '0'),
    silencioInicio: process.env.SILENCIO_INICIO ? parseInt(process.env.SILENCIO_INICIO) : undefined,
    silencioFin: process.env.SILENCIO_FIN ? parseInt(process.env.SILENCIO_FIN) : undefined,
  },
  admin: {
    numero: process.env.ADMIN_NUMERO,
    nombre: process.env.ADMIN_NOMBRE || 'Admin',
  },
  bot: {
    nodeEnv: process.env.NODE_ENV || 'development',
    prefijo: process.env.PREFIJO_COMANDO || '!',
  }
};

const ZONAS_HORARIAS = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Bogota',
  'America/Lima',
  'America/Buenos_Aires',
  'Europe/Madrid',
];

function validarConfiguracion(config = ENV) {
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

export { ENV, validarConfiguracion, ZONAS_HORARIAS };
