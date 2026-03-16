import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filepath, content) {
    const tempFilepath = `${filepath}.tmp`;

    // Ensure the directory exists
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    // Write to a temporary file first
    fs.writeFileSync(tempFilepath, content);

    // Rename to the actual file (this is atomic on most OS)
    fs.renameSync(tempFilepath, filepath);
}
