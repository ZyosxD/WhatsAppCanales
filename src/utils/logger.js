import chalk from 'chalk';
import cliTable3 from 'cli-table3';

class Logger {
  redact(val) {
    if (!val || typeof val !== 'string') return val;
    // Mask phone numbers/WhatsApp IDs: Keep first 3 digits, replace middle with ***
    // WhatsApp IDs usually look like: 13851234567@c.us
    if (val.includes('@')) {
      const parts = val.split('@');
      const num = parts[0];
      if (num.length > 3) {
        return num.substring(0, 3) + '***' + '@' + parts[1];
      }
      return '***@' + parts[1];
    }
    // Mask general names: Keep first and last, *** middle
    if (val.length > 2) {
      return val.substring(0, 1) + '***' + val.substring(val.length - 1);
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

  error(msg, err) {
    console.error(chalk.red(`[ERROR] ${msg}`));
    if (err) console.error(chalk.red(err.stack || err));
  }

  debug(msg) {
    if (process.env.NODE_ENV === 'development') {
      console.log(chalk.gray(`[DEBUG] ${msg}`));
    }
  }

  banner() {
    console.log(chalk.green('==============================================================================='));
    console.log(chalk.green('    _       ___       ___  ___________  _____  ___  ____  ____   ____  ____  ____ '));
    console.log(chalk.green('   | |     / / /      / | |____   ____|/ ___/ /   | |    \\|    \\ | __ \\| __ \\|    \\'));
    console.log(chalk.green('   | | /| / / /_     /  |   / / / /    \\__ \\ / /| | |  __/|  __/| |_\\ | |_\\ |  __/|'));
    console.log(chalk.green('   | |/ |/ / __ \\   / /| |  / / / /    ___/ // ___ || |   | |   |  __/ |  __/ |   |'));
    console.log(chalk.green('   |___/|__/_/ /_/  /_/ |_| /_/ /_/    /____//_/  |_|_|   |_|   |_|    |_|   |_|   |'));
    console.log(chalk.green('==============================================================================='));
  }

  separador(titulo) {
    console.log(chalk.cyan(`\n═══ ${titulo} ═══\n`));
  }

  reenvio(origen, destino, ok) {
    if (ok) {
      console.log(chalk.green(`[✓] ${origen} → ${destino}`));
    } else {
      console.log(chalk.red(`[✗] ${origen} → ${destino}`));
    }
  }

  estado(obj) {
    const table = new cliTable3({
      head: [chalk.cyan('Propiedad'), chalk.cyan('Valor')],
    });
    for (const [key, value] of Object.entries(obj)) {
      table.push([key, String(value)]);
    }
    console.log(table.toString());
  }
}

export const log = new Logger();
