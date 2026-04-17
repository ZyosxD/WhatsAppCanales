import chalk from 'chalk';

class Logger {
  constructor() {
    this.bannerText = `
 __      __  _             _          _                     ___         _
 \\ \\    / / | |__   __ _  | |_   ___ | |__   __ _  _ __    | _ )  ___  | |_
  \\ \\/\\/ /  | '_ \\ / _\` | |  _| (_-< | '_ \\ / _\` || '_ \\   | _ \\ / _ \\ |  _|
   \\_/\\_/   |_| |_|\\__,_|  \\__| /__/ |_.__/ \\__,_|| .__/   |___/ \\___/  \\__|
                                                  |_|
`;
  }

  redact(val) {
    if (!val) return val;
    const str = String(val);
    // WhatsApp IDs typically contain phone numbers ending in @c.us or @g.us
    if (str.includes('@')) {
      const parts = str.split('@');
      const num = parts[0];
      if (num.length > 3) {
        parts[0] = num.substring(0, 3) + '***';
      }
      return parts.join('@');
    }
    // Simple logic for names/numbers > 2 chars
    if (str.length > 2) {
      return str.charAt(0) + '***' + str.charAt(str.length - 1);
    }
    return '***';
  }

  info(msg) {
    console.log(chalk.cyan(`[INFO] ${msg}`));
  }

  success(msg) {
    console.log(chalk.green(`[SUCCESS] ${msg}`));
  }

  warn(msg) {
    console.log(chalk.yellow(`[WARN] ${msg}`));
  }

  error(msg, err = '') {
    console.log(chalk.red(`[ERROR] ${msg}`), err);
  }

  debug(msg) {
    if (process.env.NODE_ENV === 'development') {
      console.log(chalk.gray(`[DEBUG] ${msg}`));
    }
  }

  banner() {
    console.log(chalk.green(this.bannerText));
  }

  separador(titulo) {
    console.log(chalk.blue(`\n═════ ${titulo} ═════\n`));
  }

  reenvio(origen, destino, ok) {
    const symbol = ok ? chalk.green('[✓]') : chalk.red('[✗]');
    console.log(`${symbol} ${origen} → ${destino}`);
  }

  estado(obj) {
    Object.entries(obj).forEach(([key, value]) => {
      console.log(`${chalk.cyan(key)}: ${value}`);
    });
  }
}

export const log = new Logger();
