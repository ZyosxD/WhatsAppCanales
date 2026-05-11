import test from 'node:test';
import assert from 'node:assert';
import reenvioManager from '../src/modules/reenvio.js';

test('reenvio procesarMensaje starts procesarCola asynchronously', async () => {
    reenvioManager.config.activo = true;
    reenvioManager.config.canalOrigenId = 'test@newsletter';
    reenvioManager.procesando = false;

    let procesarColaCalled = false;
    // Mock procesarCola
    const originalProcesarCola = reenvioManager.procesarCola.bind(reenvioManager);
    reenvioManager.procesarCola = async () => {
        procesarColaCalled = true;
    };

    const promise = reenvioManager.procesarMensaje({ from: 'test@newsletter', body: 'hello' });

    // procesarMensaje is async but procesarCola is not awaited inside it,
    // so it should execute sync part and return immediately
    assert.ok(promise instanceof Promise);
    await promise;

    assert.strictEqual(procesarColaCalled, true);

    // Restore
    reenvioManager.procesarCola = originalProcesarCola;
});
