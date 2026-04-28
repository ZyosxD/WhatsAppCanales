import test from 'node:test';
import assert from 'node:assert';
import { ENV, validarConfiguracion } from '../src/utils/env.js';

test('validarConfiguracion checks TIMEZONE', (t) => {
    // Save original
    const originalTimezone = ENV.horarios.timezone;

    // Test missing timezone
    ENV.horarios.timezone = undefined;
    let check = validarConfiguracion();
    assert.strictEqual(check.valido, false);
    assert.ok(check.errores.some(e => e.includes('TIMEZONE no configurada')));

    // Test with timezone
    ENV.horarios.timezone = 'America/New_York';
    check = validarConfiguracion();
    // Assuming ADMIN_NUMERO is not critical warning only
    assert.strictEqual(check.valido, true);

    // Restore
    ENV.horarios.timezone = originalTimezone;
});

test('validarConfiguracion handles warnings without invalidating', (t) => {
    const originalTimezone = ENV.horarios.timezone;
    const originalAdmin = ENV.admin.numero;

    ENV.horarios.timezone = 'America/New_York';
    ENV.admin.numero = undefined;

    const check = validarConfiguracion();
    assert.strictEqual(check.valido, true); // Still true because ADMIN_NUMERO is a warning
    assert.ok(check.errores.some(e => e.includes('ADMIN_NUMERO no configurado')));

    // Restore
    ENV.horarios.timezone = originalTimezone;
    ENV.admin.numero = originalAdmin;
});
