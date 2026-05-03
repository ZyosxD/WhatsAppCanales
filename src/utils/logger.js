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
      console.table(obj);
  },
  redact: (val) => {
    if (!val || typeof val !== 'string') return val;

    // Mask WhatsApp IDs or Phone Numbers (e.g. 5551234567@c.us, 123456789)
    // Preserving first 3 digits, masking the rest before @
    if (val.includes('@') || /^\d+$/.test(val)) {
        let parts = val.split('@');
        let num = parts[0];
        if (num.length > 3) {
            num = num.substring(0, 3) + '***' + num.slice(-2); // Or just *** for middle
            // Actually, instruction says "preserves first 3 chars... replacing the middle with ***"
            // Let's refine. "preserves first 3 digits for WhatsApp IDs/phone numbers"
            num = num.substring(0, 3) + '***';
        }
        parts[0] = num;
        return parts.join('@');
    }

    // Mask names (preserves first and last characters for length > 2)
    if (val.length > 2) {
      return val.charAt(0) + '***' + val.charAt(val.length - 1);
    }
    return val;
  }
};

export default log;
