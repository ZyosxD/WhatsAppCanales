import test from 'node:test';
import assert from 'node:assert';
import { ENV, validarConfiguracion } from '../src/utils/env.js';
import controlHumano from '../src/modules/controlHumano.js';

test('validarConfiguracion', (t) => {
  const configValida = {
    horarios: { timezone: 'America/New_York' },
    admin: { numero: '1234567890' },
  };

  const configInvalida = {
    horarios: { timezone: null },
    admin: { numero: null },
  };

  const check1 = validarConfiguracion(configValida);
  assert.strictEqual(check1.valido, true);

  const check2 = validarConfiguracion(configInvalida);
  assert.strictEqual(check2.valido, false);
});

test('controlHumano default dataFile', (t) => {
  assert.strictEqual(controlHumano.dataFile, 'data/control-humano.json');
});
