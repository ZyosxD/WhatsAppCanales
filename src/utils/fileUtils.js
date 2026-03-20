import fs from 'fs';
import path from 'path';

/**
 * Escribe un archivo de forma atómica usando un archivo temporal.
 *
 * @param {string} filepath Ruta del archivo destino
 * @param {string} content Contenido a escribir
 */
export function atomicWriteFileSync(filepath, content) {
    const tempFilepath = `${filepath}.${Date.now()}.tmp`;

    // Asegurar que el directorio existe
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    try {
        // Escribir en archivo temporal
        fs.writeFileSync(tempFilepath, content, 'utf8');

        // Renombrar el archivo temporal al nombre final (operación atómica)
        fs.renameSync(tempFilepath, filepath);
    } catch (error) {
        // Limpiar archivo temporal si hubo error
        if (fs.existsSync(tempFilepath)) {
            try {
                fs.unlinkSync(tempFilepath);
            } catch (cleanupError) {
                // Ignore cleanup errors
            }
        }
        throw error;
    }
}
