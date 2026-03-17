import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filePath, data) {
    const tempPath = `${filePath}.${Date.now()}.tmp`;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(tempPath, data, 'utf8');
    fs.renameSync(tempPath, filePath);
}
