import chalk from 'chalk';
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

const redact = (val) => {
    if (!val || typeof val !== 'string') return val;

    // Mask IDs/Phone numbers (e.g. 13851234567@c.us, 13851234567)
    // Preserves first 3 digits, replaces middle with '***'
    if (/^\d+(@[a-zA-Z.]+)?$/.test(val) || /^\d+$/.test(val)) {
        let numberPart = val;
        let domainPart = '';
        if (val.includes('@')) {
            const parts = val.split('@');
            numberPart = parts[0];
            domainPart = '@' + parts[1];
        }

        if (numberPart.length <= 3) return val;

        return numberPart.substring(0, 3) + '***' + domainPart;
    }

    // Mask names (preserves first and last characters for names > 2)
    if (val.length > 2) {
        return val.charAt(0) + '***' + val.charAt(val.length - 1);
    }

    return '***';
};

const log = {
  redact,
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
      console.table(obj);
  }
};

export default log;
