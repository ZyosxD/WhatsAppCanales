import test from 'node:test';
import assert from 'node:assert';
import respuestasAutomaticas from '../src/modules/respuestasAutomaticas.js';

test('respuestasAutomaticas edge cases', async () => {
    // 1. missing body in debeResponder
    assert.strictEqual(respuestasAutomaticas.debeResponder(null, 'from'), false);
    assert.strictEqual(respuestasAutomaticas.debeResponder(undefined, 'from'), false);

    // 2. missing body in procesarMensaje
    assert.strictEqual(respuestasAutomaticas.procesarMensaje(null, 'from'), null);
    assert.strictEqual(respuestasAutomaticas.procesarMensaje(undefined, 'from'), null);
});
