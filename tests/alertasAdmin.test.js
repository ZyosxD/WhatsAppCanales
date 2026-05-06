import test from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('AlertasAdmin.procesarMensaje', async (t) => {
    // Override log to avoid printing during tests
    const originalLogWarn = (await import('../src/utils/logger.js')).default.warn;
    (await import('../src/utils/logger.js')).default.warn = () => {};

    await t.test('debe retornar null para strings vacíos o undefined', async () => {
        const res1 = await alertasAdmin.procesarMensaje({ body: '' }, {});
        assert.strictEqual(res1, null);

        const res2 = await alertasAdmin.procesarMensaje({ }, {});
        assert.strictEqual(res2, null);

        const res3 = await alertasAdmin.procesarMensaje(null, {});
        assert.strictEqual(res3, null);

        const res4 = await alertasAdmin.procesarMensaje({ body: null }, {});
        assert.strictEqual(res4, null);
    });

    await t.test('debe detectar urgentes', async () => {
        const res = await alertasAdmin.procesarMensaje({ body: 'hola esto es urgente', from: '123' }, {});
        assert.strictEqual(res?.tipo, 'urgente');
        assert.ok(res.palabras.includes('urgente'));
    });

    await t.test('debe detectar oportunidad', async () => {
        const res = await alertasAdmin.procesarMensaje({ body: 'cuanto cuesta este producto', from: '123' }, {});
        assert.strictEqual(res?.tipo, 'oportunidad');
        assert.ok(res.palabras.includes('cuanto cuesta'));
    });

    await t.test('debe detectar importante', async () => {
        const res = await alertasAdmin.procesarMensaje({ body: 'tengo un problema', from: '123' }, {});
        assert.strictEqual(res?.tipo, 'importante');
        assert.ok(res.palabras.includes('problema'));
    });

    await t.test('debe evaluar urgent > oportunidad > importante', async () => {
        // Contains all three types of words
        const res = await alertasAdmin.procesarMensaje({ body: 'es urgente saber el precio del problema', from: '123' }, {});
        assert.strictEqual(res?.tipo, 'urgente');
    });

    // Restore original
    (await import('../src/utils/logger.js')).default.warn = originalLogWarn;
});
