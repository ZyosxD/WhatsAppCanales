import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filePath, data) {
    const tempFile = `${filePath}.tmp.${Date.now()}`;
    try {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        fs.writeFileSync(tempFile, data, 'utf8');
        fs.renameSync(tempFile, filePath);
    } catch (err) {
        if (fs.existsSync(tempFile)) {
            try {
                fs.unlinkSync(tempFile);
            } catch (e) {}
        }
        throw err;
    }
}
