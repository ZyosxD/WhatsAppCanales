@echo off
chcp 65001 >nul
color 0a
title WHATSAPP BOT EMPRESARIAL v1.4.3
mode con:cols=120 lines=35

echo.
echo     WHATSAPP BOT EMPRESARIAL
echo     ------------------------
echo.
echo     Iniciando sistema...
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [!] Node.js no esta instalado.
    pause
    goto :EOF
)

if not exist "node_modules\" (
    echo [*] Instalando dependencias...
    call npm install
)

echo [*] Lanzando Bot...
node src/index.js
pause
