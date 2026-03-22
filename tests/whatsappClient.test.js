import test from 'node:test';
import assert from 'node:assert';
import whatsappClient from '../src/modules/whatsappClient.js';

test('WhatsAppClient should be a singleton with instance properties correctly initialized', (t) => {
    assert.strictEqual(whatsappClient.ready, false);

    // Simulate setting it ready
    whatsappClient.ready = true;
    assert.strictEqual(whatsappClient.estaConectado(), true);

    // Reset instance properties to ensure test isolation
    whatsappClient.ready = false;
    assert.strictEqual(whatsappClient.estaConectado(), false);
});
