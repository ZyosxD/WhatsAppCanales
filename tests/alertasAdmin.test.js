import test from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('alertasAdmin procesarMensaje edge cases', async (t) => {
    const contacto = { pushname: 'Test' };

    // Missing body
    let res = await alertasAdmin.procesarMensaje({}, contacto);
    assert.strictEqual(res, null);

    // null body
    res = await alertasAdmin.procesarMensaje({ body: null }, contacto);
    assert.strictEqual(res, null);

    // undefined body
    res = await alertasAdmin.procesarMensaje({ body: undefined }, contacto);
    assert.strictEqual(res, null);

    // empty string body
    res = await alertasAdmin.procesarMensaje({ body: '' }, contacto);
    assert.strictEqual(res, null);

    // Non-string body
    res = await alertasAdmin.procesarMensaje({ body: 123 }, contacto);
    assert.strictEqual(res, null);
});
