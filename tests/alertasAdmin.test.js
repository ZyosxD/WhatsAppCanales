import test from 'node:test';
import assert from 'node:assert';

test('AlertasAdmin procesarMensaje handles invalid body safely', async (t) => {
    // Basic structural test ensuring no crash
    // Since we use experimental-test-module-mocks, we'll patch log during tests inside the runtime if needed,
    // but the most important thing is that `alertasAdmin.js` itself checks `typeof mensaje.body`.

    const { default: alertasAdmin } = await import('../src/modules/alertasAdmin.js');

    const res1 = await alertasAdmin.procesarMensaje(null, {});
    assert.strictEqual(res1, null, 'Should return null for null message');

    const res2 = await alertasAdmin.procesarMensaje({ body: null }, {});
    assert.strictEqual(res2, null, 'Should return null for null body');

    const res3 = await alertasAdmin.procesarMensaje({ body: undefined }, {});
    assert.strictEqual(res3, null, 'Should return null for undefined body');

    const res4 = await alertasAdmin.procesarMensaje({ body: '' }, {});
    assert.strictEqual(res4, null, 'Should return null for empty body');

    const res5 = await alertasAdmin.procesarMensaje({ body: { msg: 'not a string' } }, {});
    assert.strictEqual(res5, null, 'Should return null for object body');
});