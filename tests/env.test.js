import test from 'node:test';
import assert from 'node:assert';
import { ENV, validarConfiguracion } from '../src/utils/env.js';

test('validarConfiguracion validates custom config properly', (t) => {
    const customConfig = {
        horarios: { timezone: 'America/New_York' },
        admin: { numero: '123456789' }
    };

    const result = validarConfiguracion(customConfig);
    assert.strictEqual(result.valido, true);
    assert.strictEqual(result.errores.length, 0);

    const badConfig = {
        horarios: { timezone: null },
        admin: { numero: null }
    };

    const badResult = validarConfiguracion(badConfig);
    assert.strictEqual(badResult.valido, false);
    assert.strictEqual(badResult.errores.length, 2);
});
