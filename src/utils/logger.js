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

    // Mask WhatsApp IDs / phone numbers
    // Usually they are like 1234567890@c.us or just 1234567890
    if (/^\d{8,}/.test(val.split('@')[0])) {
        const parts = val.split('@');
        const num = parts[0];
        const domain = parts.length > 1 ? '@' + parts[1] : '';
        if (num.length > 3) {
            return num.substring(0, 3) + '***' + domain;
        }
    }

    // Mask names: first and last character, replacing middle with '***' if length > 2
    // Basic heuristic: if it's not a number and it looks like a name... well, we can just apply this if it's passed.
    // The prompt says: "The log.redact(val) utility in src/utils/logger.js implements PII masking: it preserves the first 3 digits for WhatsApp IDs/phone numbers and the first and last characters for names (length > 2), replacing the middle with '***'."

    // If we only know it's a string, we might try to guess if it's a phone number or a name.
    // Alternatively, we just implement a general redact function that handles both.

    // Check if it's mostly numbers (phone number)
    const isPhoneNumber = /^[\d\+\s\-]+(@[c\.us|g\.us|newsletter]+)?$/.test(val) || /\d{8,}/.test(val);

    if (isPhoneNumber) {
        const parts = val.split('@');
        const num = parts[0].replace(/[^\d+]/g, ''); // Extract just the digits and +
        const domain = parts.length > 1 ? '@' + parts[1] : '';
        if (num.length > 3) {
             // prompt: "preserves the first 3 digits for WhatsApp IDs/phone numbers"
            return num.substring(0, 3) + '***' + domain;
        }
        return val;
    } else {
        // Treat as name
        if (val.length > 2) {
            return val.charAt(0) + '***' + val.charAt(val.length - 1);
        }
        return val;
    }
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
