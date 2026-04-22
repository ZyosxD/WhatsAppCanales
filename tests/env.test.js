import test from 'node:test';
import assert from 'node:assert';
import { ENV, validarConfiguracion } from '../src/utils/env.js';

test('validarConfiguracion test', (t) => {
    // Save original values
    const originalTz = ENV.horarios.timezone;
    const originalAdmin = ENV.admin.numero;

    // Test 1: valid configuration
    ENV.horarios.timezone = 'America/New_York';
    ENV.admin.numero = '1234567890';
    let res = validarConfiguracion();
    assert.strictEqual(res.valido, true);
    assert.strictEqual(res.errores.length, 0);

    // Test 2: Missing timezone (critical error)
    ENV.horarios.timezone = undefined;
    res = validarConfiguracion();
    assert.strictEqual(res.valido, false);
    assert.ok(res.errores.some(e => e.includes('❌')));

    // Test 3: Missing admin numero (warning, but valid if timezone is present)
    ENV.horarios.timezone = 'America/New_York';
    ENV.admin.numero = undefined;
    res = validarConfiguracion();
    assert.strictEqual(res.valido, true);
    assert.ok(res.errores.some(e => e.includes('⚠️')));

    // Test 4: Missing both
    ENV.horarios.timezone = undefined;
    ENV.admin.numero = undefined;
    res = validarConfiguracion();
    assert.strictEqual(res.valido, false);
    assert.strictEqual(res.errores.length, 2);

    // Restore original values
    ENV.horarios.timezone = originalTz;
    ENV.admin.numero = originalAdmin;
});
