@echo off
chcp 65001 >nul
color 0a
title WHATSAPP BOT EMPRESARIAL v1.4.3
mode con: cols=120 lines=35

echo.
echo ==============================================================================
echo                      WHATSAPP BOT EMPRESARIAL v1.4.3
echo ==============================================================================
echo.
echo Verificando dependencias...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado. Por favor instálalo desde nodejs.org
    pause
    goto end
)

if not exist node_modules (
    echo [INFO] Instalando dependencias de npm...
    npm install
)

echo.
echo [INFO] Iniciando el bot...
echo ==============================================================================
echo.
npm start
pause

:end
