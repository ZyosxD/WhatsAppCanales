import { test } from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';
import log from '../src/utils/logger.js';

// Patch log.warn and log.redact
log.warn = () => {};
if (!log.redact) {
    log.redact = (val) => val;
}

test('procesarMensaje returns null for empty body, null, undefined, and missing body', async () => {
    assert.strictEqual(await alertasAdmin.procesarMensaje(null, {}), null);
    assert.strictEqual(await alertasAdmin.procesarMensaje({}, {}), null);
    assert.strictEqual(await alertasAdmin.procesarMensaje({ body: null }, {}), null);
    assert.strictEqual(await alertasAdmin.procesarMensaje({ body: undefined }, {}), null);
    assert.strictEqual(await alertasAdmin.procesarMensaje({ body: '' }, {}), null);
});

test('procesarMensaje returns null for non-string body', async () => {
    assert.strictEqual(await alertasAdmin.procesarMensaje({ body: { type: 'image' } }, {}), null);
    assert.strictEqual(await alertasAdmin.procesarMensaje({ body: 12345 }, {}), null);
});

test('procesarMensaje correctly identifies urgente', async () => {
    const res = await alertasAdmin.procesarMensaje({ body: 'tengo una emergencia muy grave', from: '123@c.us' }, {});
    assert.strictEqual(res.tipo, 'urgente');
    assert.deepStrictEqual(res.palabras, ['emergencia']);
});

test('procesarMensaje correctly prioritizes urgente over oportunidad', async () => {
    const res = await alertasAdmin.procesarMensaje({ body: 'tengo una emergencia pero me interesa', from: '123@c.us' }, {});
    assert.strictEqual(res.tipo, 'urgente');
    assert.deepStrictEqual(res.palabras, ['emergencia']);
});

test('procesarMensaje correctly identifies oportunidad', async () => {
    const res = await alertasAdmin.procesarMensaje({ body: 'hola, quiero contratar', from: '123@c.us' }, {});
    assert.strictEqual(res.tipo, 'oportunidad');
    assert.deepStrictEqual(res.palabras, ['quiero contratar']);
});

test('procesarMensaje correctly identifies importante', async () => {
    const res = await alertasAdmin.procesarMensaje({ body: 'tengo un problema', from: '123@c.us' }, {});
    assert.strictEqual(res.tipo, 'importante');
    assert.deepStrictEqual(res.palabras, ['problema']);
});

test('procesarMensaje correctly returns null when no keywords match', async () => {
    const res = await alertasAdmin.procesarMensaje({ body: 'hola, ¿cómo estás?', from: '123@c.us' }, {});
    assert.strictEqual(res, null);
});
