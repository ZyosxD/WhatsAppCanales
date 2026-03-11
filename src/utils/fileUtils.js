import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filePath, data) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    const tempFilePath = `${filePath}.${Date.now()}.tmp`;
    fs.writeFileSync(tempFilePath, data, 'utf8');
    fs.renameSync(tempFilePath, filePath);
}
