import assert from 'node:assert';
import test from 'node:test';
import alertasAdmin from '../src/modules/alertasAdmin.js';
import controlHumano from '../src/modules/controlHumano.js';
import whatsappClient from '../src/modules/whatsappClient.js';
import estadisticas from '../src/modules/estadisticas.js';

test('AlertasAdmin procesarMensaje devuelve null en edge cases', async (t) => {
    // Stub methods to prevent errors
    const originalNotificar = controlHumano.notificarMensajeUrgente;
    const originalEnviar = whatsappClient.enviarMensaje;
    const originalPausar = controlHumano.pausarContacto;
    const originalReg = estadisticas.registrarAlerta;

    controlHumano.notificarMensajeUrgente = async () => {};
    whatsappClient.enviarMensaje = async () => {};
    controlHumano.pausarContacto = async () => {};
    estadisticas.registrarAlerta = async () => {};

    try {
        let res = await alertasAdmin.procesarMensaje(null, {});
        assert.strictEqual(res, null, 'Should return null for null message');

        res = await alertasAdmin.procesarMensaje(undefined, {});
        assert.strictEqual(res, null, 'Should return null for undefined message');

        res = await alertasAdmin.procesarMensaje({}, {});
        assert.strictEqual(res, null, 'Should return null for message without body');

        res = await alertasAdmin.procesarMensaje({ body: '' }, {});
        assert.strictEqual(res, null, 'Should return null for empty string body');

        res = await alertasAdmin.procesarMensaje({ body: '   ' }, {});
        assert.strictEqual(res, null, 'Should return null for blank string body');

        res = await alertasAdmin.procesarMensaje({ body: 123 }, {});
        assert.strictEqual(res, null, 'Should return null for non-string body');
    } finally {
        controlHumano.notificarMensajeUrgente = originalNotificar;
        whatsappClient.enviarMensaje = originalEnviar;
        controlHumano.pausarContacto = originalPausar;
        estadisticas.registrarAlerta = originalReg;
    }
});
