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
    try {
      // Need to dynamically import cli-table3 because of ESM
      import('cli-table3').then((module) => {
        const Table = module.default;
        if (Array.isArray(obj)) {
          if (obj.length === 0) {
            console.log(chalk.gray('  [Sin datos]'));
            return;
          }
          const keys = Object.keys(obj[0]);
          const table = new Table({ head: keys.map(k => chalk.cyan(k)) });
          obj.forEach(item => {
            table.push(keys.map(k => {
              const val = item[k];
              return typeof val === 'object' ? JSON.stringify(val) : String(val);
            }));
          });
          console.log(table.toString());
        } else if (typeof obj === 'object' && obj !== null) {
          const keys = Object.keys(obj);
          if (keys.length === 0) {
             console.log(chalk.gray('  [Sin datos]'));
             return;
          }
          const table = new Table({ head: [chalk.cyan('Propiedad'), chalk.cyan('Valor')] });
          keys.forEach(k => {
            const val = obj[k];
            table.push([k, typeof val === 'object' ? JSON.stringify(val) : String(val)]);
          });
          console.log(table.toString());
        } else {
           console.log(obj);
        }
      });
    } catch (e) {
      console.table(obj);
    }
  }
};

export default log;
