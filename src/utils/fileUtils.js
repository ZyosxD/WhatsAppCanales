import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filepath, data) {
    const tmpFile = `${filepath}.tmp.${Date.now()}`;
    const dir = path.dirname(filepath);

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    try {
        fs.writeFileSync(tmpFile, data, 'utf8');
        fs.renameSync(tmpFile, filepath);
    } catch (err) {
        if (fs.existsSync(tmpFile)) {
            try {
                fs.unlinkSync(tmpFile);
            } catch (e) {
                // Ignore unlink errors
            }
        }
        throw err;
    }
}
