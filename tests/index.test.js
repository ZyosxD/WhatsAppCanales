import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import { ENV, validarConfiguracion } from '../src/utils/env.js';
import logger from '../src/utils/logger.js';
import controlHumano from '../src/modules/controlHumano.js';

test('validarConfiguracion checks correctly', (t) => {
    const originalTimezone = ENV.horarios.timezone;
    const originalNumero = ENV.admin.numero;

    // Test missing timezone
    ENV.horarios.timezone = undefined;
    ENV.admin.numero = '1234';
    let res = validarConfiguracion();
    assert.strictEqual(res.valido, false);
    assert.ok(res.errores.some(e => e.includes('TIMEZONE no configurada')));

    // Test missing numero but timezone present
    ENV.horarios.timezone = 'America/Denver';
    ENV.admin.numero = undefined;
    res = validarConfiguracion();
    assert.strictEqual(res.valido, true); // valid because missing numero is a warning
    assert.ok(res.errores.some(e => e.includes('ADMIN_NUMERO no configurado')));

    // Reset
    ENV.horarios.timezone = originalTimezone;
    ENV.admin.numero = originalNumero;
});

test('logger redact works correctly', (t) => {
    assert.strictEqual(logger.redact('1234567890@c.us'), '123***');
    assert.strictEqual(logger.redact('+1234567890'), '+123***');
    assert.strictEqual(logger.redact('Juan'), 'J***n');
    assert.strictEqual(logger.redact('Si'), '***');
});

test('controlHumano estaEnPausa returns correctly', (t) => {
    controlHumano.contactosEnPausa = {};
    assert.strictEqual(controlHumano.estaEnPausa('123'), false);

    controlHumano.contactosEnPausa['123'] = { hasta: new Date(Date.now() + 10000).toISOString() };
    assert.strictEqual(controlHumano.estaEnPausa('123'), true);

    controlHumano.contactosEnPausa['123'] = { hasta: new Date(Date.now() - 10000).toISOString() };
    assert.strictEqual(controlHumano.estaEnPausa('123'), false); // Should auto-delete and return false
});