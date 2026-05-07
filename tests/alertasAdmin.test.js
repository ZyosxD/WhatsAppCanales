import test from 'node:test';
import assert from 'node:assert';

// Mock dependencies
import alertasAdmin from '../src/modules/alertasAdmin.js';
import log from '../src/utils/logger.js';

// Functional mocking: override log to avoid prints during tests
log.warn = () => {};
log.info = () => {};
log.error = () => {};

test('AlertasAdmin - procesarMensaje handles invalid inputs correctly', async (t) => {
    // 1. empty string
    let result = await alertasAdmin.procesarMensaje({ body: '' }, { pushname: 'test' });
    assert.strictEqual(result, null);

    // 2. null
    result = await alertasAdmin.procesarMensaje({ body: null }, { pushname: 'test' });
    assert.strictEqual(result, null);

    // 3. undefined
    result = await alertasAdmin.procesarMensaje({ body: undefined }, { pushname: 'test' });
    assert.strictEqual(result, null);

    // 4. missing body property
    result = await alertasAdmin.procesarMensaje({}, { pushname: 'test' });
    assert.strictEqual(result, null);
});
