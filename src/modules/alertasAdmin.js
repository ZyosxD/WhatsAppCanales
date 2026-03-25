import log from '../utils/logger.js';
import { ENV } from '../utils/env.js';

class AlertasAdmin {
  constructor() {
    this.palabrasUrgentes = [
      'urgente', 'emergencia', 'ayuda urgente', 'socorro',
      'me van a deportar', 'detenido', 'hospital'
    ];
    this.palabrasImportantes = [
      'problema', 'queja', 'reclamo', 'molesto',
      'no funciona', 'mal servicio', 'reembolso'
    ];
    this.palabrasOportunidad = [
      'quiero contratar', 'me interesa', 'cuanto cuesta',
      'precio', 'cotizacion', 'presupuesto'
    ];
  }

  // Need to inject controlHumano dependency or use it
  setControlHumano(ch) {
      this.controlHumano = ch;
  }

  enHorarioSilencioso() {
      if (!ENV.horarios.silencioInicio || !ENV.horarios.silencioFin) return false;

      const formatterTime = new Intl.DateTimeFormat('en-US', {
          timeZone: ENV.horarios.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
      });

      let currentTimeString = formatterTime.format(new Date());
      if (currentTimeString.startsWith('24:')) {
          currentTimeString = '00:' + currentTimeString.split(':')[1];
      }

      const [ahoraH, ahoraM] = currentTimeString.split(':').map(Number);
      const minutosAhora = ahoraH * 60 + ahoraM;

      const [inicioH, inicioM] = ENV.horarios.silencioInicio.split(':').map(Number);
      const minutosInicio = inicioH * 60 + inicioM;

      const [finH, finM] = ENV.horarios.silencioFin.split(':').map(Number);
      const minutosFin = finH * 60 + finM;

      if (minutosInicio < minutosFin) {
          return minutosAhora >= minutosInicio && minutosAhora <= minutosFin;
      } else {
          return minutosAhora >= minutosInicio || minutosAhora <= minutosFin;
      }
  }

  async procesarMensaje(mensaje, contacto) {
      if (!mensaje.body) return null;
      const body = mensaje.body.toLowerCase();

      let tipo = null;
      let palabrasEncontradas = [];

      // Check Urgent
      const urgentes = this.palabrasUrgentes.filter(p => body.includes(p));
      if (urgentes.length > 0) {
          tipo = 'urgente';
          palabrasEncontradas = urgentes;
      } else {
          // Check Opportunity
          const oportunidades = this.palabrasOportunidad.filter(p => body.includes(p));
          if (oportunidades.length > 0) {
              tipo = 'oportunidad';
              palabrasEncontradas = oportunidades;
          } else {
              // Check Important
              const importantes = this.palabrasImportantes.filter(p => body.includes(p));
              if (importantes.length > 0) {
                  tipo = 'importante';
                  palabrasEncontradas = importantes;
              }
          }
      }

      if (tipo) {
          log.warn(`Alerta detectada [${tipo}]: ${palabrasEncontradas.join(', ')} en mensaje de ${mensaje.from}`);

          if (this.enHorarioSilencioso() && tipo !== 'urgente') {
              log.info('Alerta suprimida por horario silencioso.');
              return { tipo, palabras: palabrasEncontradas, suprimida: true };
          }

          return { tipo, palabras: palabrasEncontradas, suprimida: false };
      }

      return null;
  }
}

export default new AlertasAdmin();
