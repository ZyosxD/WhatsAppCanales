import fs from 'fs';
import path from 'path';

export function atomicWriteFileSync(filepath, data) {
  const dir = path.dirname(filepath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const tempFilepath = `${filepath}.tmp.${Date.now()}`;

  try {
    fs.writeFileSync(tempFilepath, data);
    fs.renameSync(tempFilepath, filepath);
  } catch (error) {
    if (fs.existsSync(tempFilepath)) {
      try {
        fs.unlinkSync(tempFilepath);
      } catch (unlinkError) {
        // Ignore unlink error
      }
    }
    throw error;
  }
}
