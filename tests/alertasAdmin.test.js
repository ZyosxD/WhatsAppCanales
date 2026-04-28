import test from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('alertasAdmin returns null for edge cases', async (t) => {
    const edgeCases = [
        null,
        undefined,
        {},
        { body: null },
        { body: '' },
        { body: '   ' }
    ];

    for (const msg of edgeCases) {
        const result = await alertasAdmin.procesarMensaje(msg, {});
        assert.strictEqual(result, null, `Failed for edge case ${JSON.stringify(msg)}`);
    }
});

test('alertasAdmin evaluates sequentially urgente > oportunidad > importante', async (t) => {
    // Has both urgente and oportunidad -> should return urgente
    const msg1 = { body: 'Tengo un problema urgente y quiero contratar su servicio', from: '123' };
    const res1 = await alertasAdmin.procesarMensaje(msg1, {});
    assert.strictEqual(res1.tipo, 'urgente');

    // Has oportunidad and importante -> should return oportunidad
    const msg2 = { body: 'Tengo una queja pero me interesa', from: '123' };
    const res2 = await alertasAdmin.procesarMensaje(msg2, {});
    assert.strictEqual(res2.tipo, 'oportunidad');
});
