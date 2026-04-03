import chalk from 'chalk';
import winston from 'winston';
import Table from 'cli-table3';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

const log = {
  info: (msg) => {
    console.log(chalk.cyan(`ℹ️  ${msg}`));
    logger.info(msg);
  },
  success: (msg) => {
    console.log(chalk.green(`✅ ${msg}`));
    logger.info(`SUCCESS: ${msg}`);
  },
  warn: (msg) => {
    console.log(chalk.yellow(`⚠️  ${msg}`));
    logger.warn(msg);
  },
  error: (msg, err = '') => {
    console.log(chalk.red(`❌ ${msg}`));
    if (err) console.error(chalk.red(err));
    logger.error(`${msg} ${err}`);
  },
  debug: (msg) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(chalk.gray(`🐛 ${msg}`));
    }
  },
  banner: () => {
    console.log(chalk.green(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║                 WHATSAPP BOT EMPRESARIAL                     ║
║                       v1.4.3                                 ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    `));
  },
  separador: (titulo = '') => {
    const linea = '═'.repeat(60);
    if (titulo) {
        console.log(chalk.blue(`\n${linea}`));
        console.log(chalk.blue(`   ${titulo}`));
        console.log(chalk.blue(linea));
    } else {
        console.log(chalk.blue(`\n${linea}`));
    }
  },
  reenvio: (origen, destino, ok) => {
    const simbolo = ok ? '✅' : '❌';
    const color = ok ? chalk.green : chalk.red;
    console.log(color(`${simbolo} ${origen} → ${destino}`));
    logger.info(`REENVIO: ${origen} -> ${destino} [${ok ? 'OK' : 'FAIL'}]`);
  },
  estado: (obj) => {
      const table = new Table({
          head: [chalk.cyan('Propiedad'), chalk.cyan('Valor')],
          colWidths: [30, 50]
      });
      for (const [key, value] of Object.entries(obj)) {
          table.push([key, String(value)]);
      }
      console.log(table.toString());
  },
  redact: (str) => {
      if (!str) return str;
      const s = String(str);
      if (s.includes('@')) {
          // Check if it's a whatsapp ID like 1234567890@c.us
          const parts = s.split('@');
          const prefix = parts[0];
          if (prefix.length > 4) {
              return prefix.substring(0, 2) + '*'.repeat(prefix.length - 4) + prefix.substring(prefix.length - 2) + '@' + parts[1];
          }
          return s; // Too short to redact effectively
      }

      // Phone numbers / Names
      if (s.length > 4) {
           return s.substring(0, 2) + '*'.repeat(s.length - 4) + s.substring(s.length - 2);
      }

      return s;
  }
};

export default log;
