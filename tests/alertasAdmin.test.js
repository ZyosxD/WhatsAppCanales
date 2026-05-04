import assert from 'node:assert';
import test from 'node:test';
import { alertasAdmin } from '../src/modules/alertasAdmin.js';

test('alertasAdmin.procesarMensaje handles edge cases', async () => {
    let res = await alertasAdmin.procesarMensaje(null, {});
    assert.strictEqual(res, null);

    res = await alertasAdmin.procesarMensaje({ body: null }, {});
    assert.strictEqual(res, null);

    res = await alertasAdmin.procesarMensaje({ body: '' }, {});
    assert.strictEqual(res, null);

    res = await alertasAdmin.procesarMensaje({}, {});
    assert.strictEqual(res, null);

    // Valid check
    res = await alertasAdmin.procesarMensaje({ body: 'urgente ayuda', from: '123@c.us' }, {});
    assert.strictEqual(res.tipo, 'urgente');
});
