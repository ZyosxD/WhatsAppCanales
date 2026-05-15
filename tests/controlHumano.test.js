import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';

// We will inject the mock manually since node module mocking is unstable
test('ControlHumano cargarDatos catches fs.readFileSync errors', async (t) => {
    // Save original
    const originalReadFileSync = fs.readFileSync;
    const originalExistsSync = fs.existsSync;

    // We only mock readFileSync for our specific file to avoid crashing requires
    fs.existsSync = (path) => path === 'data/control-humano.json' ? true : originalExistsSync(path);
    fs.readFileSync = (path, enc) => {
        if (path === 'data/control-humano.json') {
             throw new Error('Mock File System Error');
        }
        return originalReadFileSync(path, enc);
    };

    // For testing `cargarDatos`, we mock the internal call
    const loggerModule = await import('../src/utils/logger.js');
    const originalError = loggerModule.default.error;

    let errorLogs = [];
    loggerModule.default.error = (msg, e) => errorLogs.push(msg);

    const controlHumanoModule = await import('../src/modules/controlHumano.js');
    const ch = controlHumanoModule.default;

    // Test
    ch.cargarDatos();

    // Verify
    assert.ok(errorLogs.some(log => log.includes('Error cargando control humano')));

    // Cleanup
    fs.readFileSync = originalReadFileSync;
    fs.existsSync = originalExistsSync;
    loggerModule.default.error = originalError;
});