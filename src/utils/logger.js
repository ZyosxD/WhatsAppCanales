import chalk from 'chalk';
import winston from 'winston';
import Table from 'cli-table3';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

const log = {
  redact: (text) => {
    if (typeof text !== 'string') return text;
    // Mask phone numbers / WhatsApp IDs: leave last 4 digits
    return text.replace(/\b(\d{6,11})(\d{4})(?:@c\.us)?\b/g, (match, prefix, suffix) => {
      return '*'.repeat(prefix.length) + suffix;
    });
  },
  info: (msg) => {
    const redactedMsg = log.redact(msg);
    console.log(chalk.cyan(`ℹ️  ${redactedMsg}`));
    logger.info(redactedMsg);
  },
  success: (msg) => {
    const redactedMsg = log.redact(msg);
    console.log(chalk.green(`✅ ${redactedMsg}`));
    logger.info(`SUCCESS: ${redactedMsg}`);
  },
  warn: (msg) => {
    const redactedMsg = log.redact(msg);
    console.log(chalk.yellow(`⚠️  ${redactedMsg}`));
    logger.warn(redactedMsg);
  },
  error: (msg, err = '') => {
    const redactedMsg = log.redact(msg);
    const redactedErr = err ? log.redact(err.toString()) : '';
    console.log(chalk.red(`❌ ${redactedMsg}`));
    if (redactedErr) console.error(chalk.red(redactedErr));
    logger.error(`${redactedMsg} ${redactedErr}`);
  },
  debug: (msg) => {
    if (process.env.NODE_ENV === 'development') {
      const redactedMsg = log.redact(msg);
      console.log(chalk.gray(`🐛 ${redactedMsg}`));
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
    const redactedOrigen = log.redact(origen);
    const redactedDestino = log.redact(destino);
    const simbolo = ok ? '✅' : '❌';
    const color = ok ? chalk.green : chalk.red;
    console.log(color(`${simbolo} ${redactedOrigen} → ${redactedDestino}`));
    logger.info(`REENVIO: ${redactedOrigen} -> ${redactedDestino} [${ok ? 'OK' : 'FAIL'}]`);
  },
  estado: (obj) => {
    if (!obj || typeof obj !== 'object') {
       console.log(obj);
       return;
    }

    // Check if array of objects for table rendering
    if (Array.isArray(obj) && obj.length > 0 && typeof obj[0] === 'object') {
       const keys = Object.keys(obj[0]);
       const table = new Table({
          head: keys.map(k => chalk.cyan(k))
       });

       obj.forEach(item => {
           table.push(keys.map(k => {
               let val = item[k];
               if (typeof val === 'object') val = JSON.stringify(val);
               return log.redact(String(val));
           }));
       });
       console.log(table.toString());
    } else if (!Array.isArray(obj)) {
       const table = new Table();
       Object.keys(obj).forEach(key => {
           let val = obj[key];
           if (typeof val === 'object') val = JSON.stringify(val);
           table.push({ [chalk.cyan(key)]: log.redact(String(val)) });
       });
       console.log(table.toString());
    } else {
       console.log(log.redact(JSON.stringify(obj, null, 2)));
    }
  }
};

export default log;
