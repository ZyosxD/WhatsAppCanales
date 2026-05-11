import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import controlHumano from '../src/modules/controlHumano.js';

test('controlHumano guardarDatos queues writes', async () => {
    // Initial state
    assert.strictEqual(controlHumano.datosPendientes, false);

    // Calling it multiple times sequentially
    const p1 = controlHumano.guardarDatos();
    const p2 = controlHumano.guardarDatos();

    // Both should use the same queue and eventually resolve
    await Promise.all([p1, p2]);

    assert.strictEqual(controlHumano.datosPendientes, false);
});
