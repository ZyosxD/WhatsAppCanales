export class MockClient {
    constructor() { this.info = { wid: { _serialized: 'me@c.us' } }; }
    async sendMessage(to, text) {
        console.log(`[Mock] Send to ${to}: ${text}`);
        return true;
    }
}
export class MockMessage {
    constructor(body, from) { this.body = body; this.from = from; }
    async getContact() { return { pushname: 'User' }; }
    async forward(to) {
        console.log(`[Mock] Forward to ${to}`);
        return true;
    }
}
