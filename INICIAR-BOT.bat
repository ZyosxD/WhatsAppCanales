@echo off
chcp 65001 >nul
title WHATSAPP BOT EMPRESARIAL v1.4.3
color 0a

echo.
echo ==============================================================
echo                 WHATSAPP BOT EMPRESARIAL
echo                       v1.4.3
echo ==============================================================
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado. Descarga desde https://nodejs.org/
    pause
    exit
)

if not exist "node_modules\" (
    echo Instalando dependencias...
    npm install
)

echo Iniciando Bot...
npm start
pause
