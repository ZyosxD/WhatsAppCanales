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
  estado: (data) => {
      if (!data) return;

      if (Array.isArray(data)) {
          if (data.length === 0) {
              console.log(chalk.gray('No hay datos.'));
              return;
          }
          const headers = Object.keys(data[0]);
          const table = new Table({
              head: headers.map(h => chalk.cyan(h)),
              wordWrap: true
          });

          data.forEach(item => {
              table.push(headers.map(h => {
                  const val = item[h];
                  return (typeof val === 'object') ? JSON.stringify(val) : String(val);
              }));
          });
          console.log(table.toString());
      } else if (typeof data === 'object') {
          const table = new Table({
              head: [chalk.cyan('Clave'), chalk.cyan('Valor')],
              wordWrap: true
          });

          for (const [key, value] of Object.entries(data)) {
              let val = value;
              if (typeof value === 'object' && value !== null) {
                  val = JSON.stringify(value, null, 2);
              }
              table.push([key, String(val)]);
          }
          console.log(table.toString());
      } else {
          console.log(data);
      }
  }
};

export default log;
