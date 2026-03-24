import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filePath, data) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    const tempFilePath = `${filePath}.${Date.now()}.tmp`;

    try {
        fs.writeFileSync(tempFilePath, data, 'utf8');
        fs.renameSync(tempFilePath, filePath);
    } catch (error) {
        if (fs.existsSync(tempFilePath)) {
            try {
                fs.unlinkSync(tempFilePath);
            } catch (unlinkError) {
                // Ignore unlink error
            }
        }
        throw error;
    }
}
