import assert from 'node:assert';
import test from 'node:test';
import { env, validarConfiguracion } from '../src/utils/env.js';

test('validarConfiguracion handles errors', () => {
    // backup
    const bckTimezone = env.horarios.timezone;
    const bckNumero = env.admin.numero;

    // Simulate missing timezone (critical)
    env.horarios.timezone = undefined;
    env.admin.numero = '123';
    let res = validarConfiguracion();
    assert.strictEqual(res.valido, false);
    assert.strictEqual(res.errores.some(e => e.includes('TIMEZONE no configurada')), true);

    // Simulate missing numero (warning only)
    env.horarios.timezone = 'America/Denver';
    env.admin.numero = undefined;
    res = validarConfiguracion();
    assert.strictEqual(res.valido, true);
    assert.strictEqual(res.errores.some(e => e.includes('ADMIN_NUMERO no configurado')), true);

    // Restore
    env.horarios.timezone = bckTimezone;
    env.admin.numero = bckNumero;
});
