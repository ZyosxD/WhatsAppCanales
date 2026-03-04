import chalk from 'chalk';
import winston from 'winston';
import Table from 'cli-table3';

const winstonLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message }) => {
      return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    })
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  winstonLogger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

export const log = {
  info: (msg) => {
    console.log(chalk.cyan(`ℹ️ ${msg}`));
    winstonLogger.info(msg);
  },
  success: (msg) => {
    console.log(chalk.green(`✅ ${msg}`));
    winstonLogger.info(msg);
  },
  warn: (msg) => {
    console.log(chalk.yellow(`⚠️ ${msg}`));
    winstonLogger.warn(msg);
  },
  error: (msg, error) => {
    console.log(chalk.red(`❌ ${msg}`));
    if (error) console.error(chalk.red(error));
    winstonLogger.error(`${msg} - ${error ? error.message : ''}`);
  },
  debug: (msg) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(chalk.gray(`🐛 ${msg}`));
    }
  },
  banner: () => {
    console.log(chalk.green(`
════════════════════════════════════════════════════════════════
    WHATSAPP BOT EMPRESARIAL v1.4.3
════════════════════════════════════════════════════════════════
    `));
  },
  separador: (titulo) => {
    console.log(chalk.blue(`\n═════ ${titulo} ═════\n`));
  },
  reenvio: (origen, destino, ok) => {
    if (ok) {
      console.log(chalk.green(`[✓] ${origen} → ${destino}`));
    } else {
      console.log(chalk.red(`[✗] ${origen} → ${destino}`));
    }
  },
  estado: (datos) => {
    const table = new Table({
      head: [chalk.cyan('Propiedad'), chalk.cyan('Valor')]
    });

    for (const [key, value] of Object.entries(datos)) {
      table.push([key, value.toString()]);
    }

    console.log(table.toString());
  }
};
