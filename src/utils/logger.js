import chalk from 'chalk';
import winston from 'winston';

const winstonLogger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    transports: [
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' })
    ]
});

// Redact function to mask phone numbers and IDs
export function redact(text) {
    if (typeof text !== 'string') return text;
    // Mask typical WhatsApp IDs like 1234567890@c.us -> 123****890@c.us
    return text.replace(/(\d{3})\d+(\d{3})(@[c|g]\.us)/g, '$1****$2$3')
               .replace(/(\+?\d{3})\d+(\d{3})/g, '$1****$2');
}

const log = {
    info: (msg) => {
        console.log(chalk.cyan(`[INFO] ${redact(msg)}`));
        winstonLogger.info(msg);
    },
    success: (msg) => {
        console.log(chalk.green(`[SUCCESS] ${redact(msg)}`));
        winstonLogger.info(msg);
    },
    warn: (msg) => {
        console.log(chalk.yellow(`[WARN] ${redact(msg)}`));
        winstonLogger.warn(msg);
    },
    error: (msg, err = '') => {
        const errMsg = err instanceof Error ? err.stack : err;
        console.log(chalk.red(`[ERROR] ${redact(msg)} ${errMsg}`));
        winstonLogger.error(`${msg} ${errMsg}`);
    },
    debug: (msg) => {
        if (process.env.NODE_ENV === 'development') {
            console.log(chalk.gray(`[DEBUG] ${redact(msg)}`));
        }
    },
    banner: () => {
        console.log(chalk.green(`
101010101010101010101010101010101010
0101010101 WHATSAPP BOT 010101010101
101010101010101010101010101010101010
        `));
    },
    separador: (titulo) => {
        console.log(chalk.cyan(`\n═══ ${titulo} ═══\n`));
    },
    reenvio: (origen, destino, ok) => {
        const symbol = ok ? chalk.green('[✓]') : chalk.red('[✗]');
        console.log(`${symbol} ${chalk.yellow(redact(origen))} → ${chalk.cyan(redact(destino))}`);
    },
    estado: (obj) => {
        for (const [key, value] of Object.entries(obj)) {
            console.log(`${chalk.bold(key)}: ${chalk.cyan(value)}`);
        }
    }
};

export default log;
