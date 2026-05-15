@echo off
chcp 65001 >nul
color 0a
mode con: cols=120 lines=35
title WHATSAPP BOT EMPRESARIAL v1.4.3

:matrix
cls
echo 01010101010101010101010101010101010101010101010101010101010101010101010101010101
echo.
echo     __          __  _           _                            ____        _
echo     \ \        / / | |         | |                          |  _ \      | |
echo      \ \  /\  / /__| |__   __ _| |_ ___  __ _ _ __  _ __    | |_) | ___ | |_
echo       \ \/  \/ / _ \ '_ \ / _` | __/ __|/ _` | '_ \| '_ \   |  _ < / _ \| __|
echo        \  /\  /  __/ | | | (_| | |_\__ \ (_| | |_) | |_) |  | |_) | (_) | |_
echo         \/  \/ \___|_| |_|\__,_|\__|___/\__,_| .__/| .__/   |____/ \___/ \__|
echo                                              | |   | |
echo                                              |_|   |_|
echo.
echo 01010101010101010101010101010101010101010101010101010101010101010101010101010101
echo.
echo Verificando dependencias...
call node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado. Por favor, instálalo desde https://nodejs.org/
    pause
    exit /b
)

if not exist "node_modules\" (
    echo Instalando dependencias (esto puede tardar unos minutos)...
    call npm install
)

echo Iniciando Bot...
call npm start
pause
