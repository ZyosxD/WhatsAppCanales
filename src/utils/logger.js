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
          chars: { 'top': '═', 'top-mid': '╤', 'top-left': '╔', 'top-right': '╗',
                   'bottom': '═', 'bottom-mid': '╧', 'bottom-left': '╚', 'bottom-right': '╝',
                   'left': '║', 'left-mid': '╟', 'mid': '─', 'mid-mid': '┼',
                   'right': '║', 'right-mid': '╢', 'middle': '│' }
      });
      for (const [key, value] of Object.entries(obj)) {
          let valStr = value;
          if (typeof value === 'object') {
              valStr = JSON.stringify(value);
          }
          table.push([key, valStr]);
      }
      console.log(table.toString());
  },
  redact: (text) => {
      if (!text) return text;
      // Redact phone numbers
      let redacted = text.replace(/\b\d{10,15}\b/g, '[REDACTED PHONE]');
      // Basic redaction of names (very simplistic, matching @c.us format id if present)
      redacted = redacted.replace(/\d{10,15}@c\.us/g, '[REDACTED ID]');
      return redacted;
  }
};

export default log;
