@echo off
color 0a
mode con cols=120 lines=35
chcp 65001 > nul
title WHATSAPP BOT

echo 101010101010101010101010101010101010
echo 0101010101 WHATSAPP BOT 010101010101
echo 101010101010101010101010101010101010
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado.
    pause
    goto :eof
)

if not exist node_modules (
    echo Instalando dependencias...
    call npm install
)

echo Iniciando Bot...
node src/index.js
pause
