import test from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

test('AlertasAdmin.procesarMensaje should return null for edge cases', async () => {
  // Mock contacto for the test
  const contacto = { pushname: 'TestUser' };

  // Test null message
  let result = await alertasAdmin.procesarMensaje({}, contacto);
  assert.strictEqual(result, null);

  // Test empty string body
  result = await alertasAdmin.procesarMensaje({ body: '' }, contacto);
  assert.strictEqual(result, null);

  // Test undefined body
  result = await alertasAdmin.procesarMensaje({ body: undefined }, contacto);
  assert.strictEqual(result, null);

  // Test null body
  result = await alertasAdmin.procesarMensaje({ body: null }, contacto);
  assert.strictEqual(result, null);
});

test('AlertasAdmin.procesarMensaje should correctly categorize alerts', async () => {
  const contacto = { pushname: 'TestUser' };

  // Test urgente
  let result = await alertasAdmin.procesarMensaje({ body: 'tengo una emergencia urgente', from: 'test' }, contacto);
  assert.strictEqual(result.tipo, 'urgente');

  // Test oportunidad
  result = await alertasAdmin.procesarMensaje({ body: 'cuanto cuesta el servicio', from: 'test' }, contacto);
  assert.strictEqual(result.tipo, 'oportunidad');

  // Test importante
  result = await alertasAdmin.procesarMensaje({ body: 'tengo un reclamo', from: 'test' }, contacto);
  assert.strictEqual(result.tipo, 'importante');

  // Test priority (urgente > oportunidad > importante)
  result = await alertasAdmin.procesarMensaje({ body: 'es urgente saber cuanto cuesta para un reclamo', from: 'test' }, contacto);
  assert.strictEqual(result.tipo, 'urgente');
});
