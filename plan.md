1. **Create Base Scripts and Configs**:
   - Use `write_file` to create `.gitignore` (ignoring `.env`, `.wwebjs_auth/`, `data/`, `logs/`).
   - Use `write_file` or bash to update `INICIAR-BOT.bat` and `iniciar-bot.sh` with the required terminal effects and commands.
   - Use `write_file` to update `ecosystem.config.cjs`.
   - Use `list_files` to verify file creation.

2. **Implement/Update Utils (`src/utils/`)**:
   - Use `write_file` to update `src/utils/env.js` for environment variable loading and validation.
   - Use `write_file` or `replace_with_git_merge_diff` on `src/utils/logger.js` to add `log.redact(val)` obeying memory constraints.
   - Use `read_file` to verify the updates.

3. **Implement Basic Logic Modules (`src/modules/`)**:
   - Use `write_file` to update `src/modules/whatsappClient.js` with correct singleton export, connection check, and fallback logic.
   - Use `write_file` to update `src/modules/antiBan.js` with random delays and wave logic.
   - Use `write_file` to update `src/modules/estadisticas.js` using synchronous `fs.writeFileSync`.
   - Use `list_files` and `read_file` to verify the modules.

4. **Implement Complex Async Modules (`src/modules/`)**:
   - Use `write_file` to create/update `src/modules/controlHumano.js` using async write with a queue and properly aligned parameters.
   - Use `write_file` to update `src/modules/formulariosLeads.js` with regex validation, `Map` for sessions, and async queue.
   - Use `write_file` to update `src/modules/respuestasAutomaticas.js` with async queue.
   - Use `write_file` to update `src/modules/mensajesProgramados.js` with async queue, chunked dispatch, and correct timezone logic.
   - Verify changes using `read_file`.

5. **Implement Remaining Logic Modules (`src/modules/`)**:
   - Use `write_file` to update `src/modules/reenvio.js` with synchronous file writes and background processing queue.
   - Use `write_file` to update `src/modules/alertasAdmin.js` with sequential filter evaluation and `enHorarioSilencioso` check.
   - Use `write_file` to create/update `src/modules/reportes.js`.
   - Use `write_file` to create/update `src/modules/menu.js`.
   - Use `list_files` and `read_file` to verify these files.

6. **Update Entry Point (`src/index.js`)**:
   - Use `write_file` to rewrite `src/index.js` to correctly enforce the strict sequential chat processing flow based on memory constraints.
   - Verify `src/index.js` using `read_file` and basic syntax check (`node -c src/index.js`).

7. **Create Output Docs**:
   - Use `write_file` to create client documentation: `Contrato-Servicio-Bot-WhatsApp.txt`, `Guia-Completa-Bot-WhatsApp-Cliente.txt`.
   - Use `write_file` to ensure `README.md`, `GUIA-RAPIDA.txt`, `COMANDOS-SERVIDOR.txt`, and `CHANGELOG.txt` are complete.

8. **Verify Logic and Tests**:
   - Use `run_in_bash_session` to run `npm install` (with possible mocks for tests) and use `node --test` to test module logic, or create temporary test scripts to verify the functionality of `alertasAdmin`, `controlHumano`, and message parsing.

9. **Pre-commit**:
   - Complete pre-commit steps using `pre_commit_instructions` to ensure proper testing, verification, review, and reflection are done.

10. **Submit the change**:
    - Use `submit` to finalize the bot code.
