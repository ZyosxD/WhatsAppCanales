@echo off
title WHATSAPP BOT v1.4.3
mode con:cols=120 lines=35
color 0a
chcp 65001 >nul

echo   _      __  __  __   ___   ______  ____   ___    ____   ____    ____  ____  ______
echo  | | /| / / / / / /  / _ | /_  __/ / __/  / _ |  / __ \ / __ \  / __ )/ __ \/_  __/
echo  | |/ |/ / / /_/ /  / __ |  / /   _\ \   / __ | / /_/ // /_/ / / __  / / / / / /
echo  |__/|__/  \____/  /_/ |_| /_/   /___/  /_/ |_|/ .___// .___/ /_/ /_/\____/ /_/
echo                                                /_/    /_/
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado. Por favor instalalo desde nodejs.org
    pause
    exit /b
)

if not exist "node_modules\" (
    echo [INFO] Instalando dependencias...
    call npm install
)

echo [INFO] Iniciando Bot...
echo.
npm start

pause