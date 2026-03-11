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
      if (typeof obj !== 'object' || obj === null) {
          console.log(obj);
          return;
      }

      const isArray = Array.isArray(obj);
      if (isArray && obj.length === 0) {
          console.log(chalk.yellow('No hay datos para mostrar.'));
          return;
      }

      if (isArray) {
          const keys = Object.keys(obj[0]);
          const table = new Table({ head: keys.map(k => chalk.cyan(k)) });
          obj.forEach(item => {
             table.push(keys.map(k => {
                 let val = item[k];
                 if (typeof val === 'object' && val !== null) {
                     val = JSON.stringify(val);
                 }
                 return String(val).substring(0, 50); // Truncate long strings
             }));
          });
          console.log(table.toString());
      } else {
          const table = new Table({ head: [chalk.cyan('Propiedad'), chalk.cyan('Valor')] });
          for (const key in obj) {
              let val = obj[key];
              if (typeof val === 'object' && val !== null) {
                  val = JSON.stringify(val);
              }
              table.push([key, String(val).substring(0, 50)]);
          }
          console.log(table.toString());
      }
  }
};

export default log;
