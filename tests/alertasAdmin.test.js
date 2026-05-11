import test from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('alertasAdmin procesarMensaje edge cases', async () => {
    // 1. empty string
    const res1 = await alertasAdmin.procesarMensaje({ body: '' }, null);
    assert.strictEqual(res1, null);

    // 2. null
    const res2 = await alertasAdmin.procesarMensaje({ body: null }, null);
    assert.strictEqual(res2, null);

    // 3. undefined
    const res3 = await alertasAdmin.procesarMensaje({ body: undefined }, null);
    assert.strictEqual(res3, null);

    // 4. missing body
    const res4 = await alertasAdmin.procesarMensaje({}, null);
    assert.strictEqual(res4, null);
});
