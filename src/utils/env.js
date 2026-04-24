import dotenv from 'dotenv';
import fs from 'fs';

// Cargar .env si existe
if (fs.existsSync('.env')) {
  dotenv.config();
}

class Environment {
  constructor() {
    this.horarios = {
      timezone: process.env.TIMEZONE,
      horaReporte: process.env.HORA_REPORTE || '22',
      minutoReporte: process.env.MINUTO_REPORTE || '0',
    };
    this.admin = {
      numero: process.env.ADMIN_NUMERO,
      nombre: process.env.ADMIN_NOMBRE || 'Admin',
    };
    this.sistema = {
      entorno: process.env.NODE_ENV || 'development',
      prefijo: process.env.PREFIJO_COMANDO || '!',
    };
  }
}

export const ENV = new Environment();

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
    errores,
  };
}
