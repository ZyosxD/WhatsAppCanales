import dotenv from 'dotenv';
dotenv.config();

const ENV = {
  horarios: {
    timezone: process.env.TIMEZONE,
    horaReporte: parseInt(process.env.HORA_REPORTE || '22'),
    minutoReporte: parseInt(process.env.MINUTO_REPORTE || '0'),
  },
  admin: {
    numero: process.env.ADMIN_NUMERO,
    nombre: process.env.ADMIN_NOMBRE || 'Admin',
  },
  bot: {
    nodeEnv: process.env.NODE_ENV || 'development',
    prefijo: process.env.PREFIJO_COMANDO || '!',
    disableSandbox: process.env.PUPPETEER_DISABLE_SANDBOX === 'true'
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

function validarConfiguracion() {
  const errores = [];

  if (!ENV.horarios.timezone) {
    errores.push('❌ TIMEZONE no configurada');
  }

  if (!ENV.admin.numero) {
    errores.push('⚠️ ADMIN_NUMERO no configurado');
  }

  return {
    valido: !errores.some(e => e.startsWith('❌')),
    errores,
  };
}

export const env = ENV;
export { ENV, validarConfiguracion, ZONAS_HORARIAS };
