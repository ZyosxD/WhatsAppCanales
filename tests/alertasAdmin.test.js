import { describe, it } from 'node:test';
import assert from 'node:assert';
import alertasAdmin from '../src/modules/alertasAdmin.js';

describe('AlertasAdmin', () => {
    it('debería retornar null si el mensaje es vacío o nulo', async () => {
        const resultNull = await alertasAdmin.procesarMensaje(null, {});
        assert.strictEqual(resultNull, null);

        const resultEmptyObj = await alertasAdmin.procesarMensaje({}, {});
        assert.strictEqual(resultEmptyObj, null);

        const resultEmptyBody = await alertasAdmin.procesarMensaje({ body: '' }, {});
        assert.strictEqual(resultEmptyBody, null);

        const resultWhitespace = await alertasAdmin.procesarMensaje({ body: '   ' }, {});
        assert.strictEqual(resultWhitespace, null);
    });

    it('debería retornar null si el mensaje no es string', async () => {
        const resultNumber = await alertasAdmin.procesarMensaje({ body: 123 }, {});
        assert.strictEqual(resultNumber, null);

        const resultObj = await alertasAdmin.procesarMensaje({ body: { type: 'image' } }, {});
        assert.strictEqual(resultObj, null);
    });

    it('debería detectar palabras urgentes', async () => {
        const result = await alertasAdmin.procesarMensaje({ body: 'Necesito ayuda urgente', from: '123@c.us' }, {});
        assert.strictEqual(result.tipo, 'urgente');
        assert.deepStrictEqual(result.palabras, ['urgente', 'ayuda urgente']);
    });

    it('debería detectar oportunidad si no es urgente', async () => {
        const result = await alertasAdmin.procesarMensaje({ body: 'quiero contratar sus servicios', from: '123@c.us' }, {});
        assert.strictEqual(result.tipo, 'oportunidad');
        assert.deepStrictEqual(result.palabras, ['quiero contratar']);
    });
});
