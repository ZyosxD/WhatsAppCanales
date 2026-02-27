import { procesarMensajeEntrante } from '../src/index.js';
import { MockMessage } from './mocks.js';
import { ENV } from '../src/utils/env.js';

ENV.admin.numero = '123456789';

async function test() {
    console.log("--- Test: Formulario Intention ---");
    // Should trigger form list
    await procesarMensajeEntrante(new MockMessage("quiero un formulario", "123@c.us"));

    console.log("\n--- Test: Auto-response ---");
    // Should trigger menu
    await procesarMensajeEntrante(new MockMessage("hola", "123@c.us"));

    console.log("\n--- Test: Urgent Alert ---");
    // Should trigger urgent
    await procesarMensajeEntrante(new MockMessage("es urgente ayuda", "123@c.us"));
}

test().catch(console.error);
