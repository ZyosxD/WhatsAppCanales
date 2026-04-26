import chalk from 'chalk';
import cliTable3 from 'cli-table3';

class Logger {
  constructor() {
    this.debugMode = process.env.NODE_ENV === 'development';
  }

  redact(val) {
    if (!val) return val;
    const str = String(val);

    // Check if it looks like a phone number or WhatsApp ID
    if (str.match(/^\d+(@[c|g]\.us)?$/)) {
      const parts = str.split('@');
      const num = parts[0];
      if (num.length > 4) {
        const masked = num.substring(0, 3) + '***' + num.substring(num.length - 2);
        return parts.length > 1 ? `${masked}@${parts[1]}` : masked;
      }
    }

    // Mask names (length > 2)
    if (str.length > 2) {
      return str.charAt(0) + '***' + str.charAt(str.length - 1);
    }

    return str;
  }

  info(message) {
    console.log(chalk.cyan('ℹ ' + message));
  }

  success(message) {
    console.log(chalk.green('✅ ' + message));
  }

  warn(message) {
    console.log(chalk.yellow('⚠️ ' + message));
  }

  error(message, err = null) {
    console.log(chalk.red('❌ ' + message));
    if (err) {
      console.error(chalk.red(err.stack || err));
    }
  }

  debug(message) {
    if (this.debugMode) {
      console.log(chalk.gray('🐛 ' + message));
    }
  }

  banner() {
    console.log(chalk.green(`
    ██╗    ██╗██╗  ██╗ █████╗ ████████╗███████╗ █████╗ ██████╗ ██████╗
    ██║    ██║██║  ██║██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔══██╗██╔══██╗
    ██║ █╗ ██║███████║███████║   ██║   ███████╗███████║██████╔╝██████╔╝
    ██║███╗██║██╔══██║██╔══██║   ██║   ╚════██║██╔══██║██╔═══╝ ██╔═══╝
    ╚███╔███╔╝██║  ██║██║  ██║   ██║   ███████║██║  ██║██║     ██║
     ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝
                                 BOT EMPRESARIAL v1.4.3
    `));
  }

  separador(titulo) {
    console.log(chalk.blue(`\n═══════ ${titulo} ═══════\n`));
  }

  reenvio(origen, destino, ok) {
    const symbol = ok ? chalk.green('✓') : chalk.red('✗');
    console.log(`[${symbol}] ${origen} → ${destino}`);
  }

  estado(obj) {
    const table = new cliTable3({
      head: ['Propiedad', 'Valor'],
      style: { head: ['cyan'] },
    });

    for (const [key, value] of Object.entries(obj)) {
      table.push([key, String(value)]);
    }

    console.log(table.toString());
  }
}

export const log = new Logger();
