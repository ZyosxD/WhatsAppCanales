@echo off
color 0a
mode con: cols=120 lines=35
title WHATSAPP BOT EMPRESARIAL
chcp 65001 >nul

echo ===============================================================================
echo                           WHATSAPP BOT EMPRESARIAL
echo ===============================================================================
echo.
echo Inicializando sistema...
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado. Por favor, instálalo desde https://nodejs.org/
    pause
    goto :EOF
)

if not exist node_modules (
    echo Instalando dependencias...
    call npm install
)

echo.
echo Iniciando Bot...
echo.

node src/index.js
pause
