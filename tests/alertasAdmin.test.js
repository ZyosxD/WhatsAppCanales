import assert from 'node:assert';
import test from 'node:test';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('AlertasAdmin - procesarMensaje edge cases', async () => {
    const contactoDummy = {};

    // empty string
    let result = await alertasAdmin.procesarMensaje({ body: '' }, contactoDummy);
    assert.strictEqual(result, null);

    result = await alertasAdmin.procesarMensaje({ body: '   ' }, contactoDummy);
    assert.strictEqual(result, null);

    // null
    result = await alertasAdmin.procesarMensaje({ body: null }, contactoDummy);
    assert.strictEqual(result, null);

    // undefined
    result = await alertasAdmin.procesarMensaje({ body: undefined }, contactoDummy);
    assert.strictEqual(result, null);

    // missing body
    result = await alertasAdmin.procesarMensaje({}, contactoDummy);
    assert.strictEqual(result, null);
});
