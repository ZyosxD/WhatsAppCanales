@echo off
chcp 65001 > nul
color 0a
mode con: cols=120 lines=35
title WHATSAPP BOT v1.4.3

:: Efecto Matrix
setlocal enabledelayedexpansion
for /l %%A in (1,1,10) do (
    set "line="
    for /l %%B in (1,1,120) do (
        set /a "rand=!random! %% 2"
        set "line=!line!!rand!"
    )
    echo !line!
)

echo.
echo  _       __ _   _    _  _____  ____    _    ____  ____    ____  ___  _____
echo ^| ^|     / /^| ^| ^| ^|  / \^|_   _^|/ ___^|  / \  ^|  _ \^|  _ \  ^| __ )/ _ \^|_   _^|
echo ^| ^| /^| / / ^| ^|_^| ^| / _ \ ^| ^|  \___ \ / _ \ ^| ^|_) ^| ^|_) ^| ^|  _ \ ^| ^| ^| ^| ^|
echo ^| ^|/ ^|/ /  ^|  _  ^|/ ___ \^| ^|   ___) / ___ \^|  __/^|  __/  ^| ^|_) ^|_^| ^| ^| ^|
echo ^|___/___/   ^|_^| ^|_^|_/   \_\_^|  ^|____/_/   \_\_^|   ^|_^|     ^|____/\___/  ^|_^|
echo.
echo ==============================================================================
echo                      INICIALIZANDO SISTEMA v1.4.3
echo ==============================================================================
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado. Por favor instala Node.js v18+.
    pause
    exit /b
)

if not exist "node_modules\" (
    echo [INFO] Instalando dependencias por primera vez...
    call npm install
)

echo [INFO] Iniciando Bot...
call npm start

pause
