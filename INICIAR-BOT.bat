@echo off
title WHATSAPP BOT - ZYOS DIGITAL
color 0a
mode con: cols=120 lines=35
chcp 65001 >nul

:check_node
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado.
    echo Por favor instale Node.js version 18 o superior.
    pause
    exit
)

if not exist node_modules (
    echo [INFO] Instalando dependencias...
    call npm install
)

cls
echo %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random%
echo %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random%
echo %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random%
echo %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random% %random%
echo.
echo    __        __ _   _      _   _____  ____      _     ____   ____      ____    ___  _____
echo    \ \      / /| | | |    / \ |_   _|/ ___|    / \   |  _ \ |  _ \    | __ )  / _ \|_   _|
echo     \ \ /\ / / | |_| |   / _ \  | |  \___ \   / _ \  | |_) || |_) |   |  _ \ | | | | | |
echo      \ V  V /  |  _  |  / ___ \ | |   ___) | / ___ \ |  __/ |  __/    | |_) || |_| | | |
echo       \_/\_/   |_| |_| /_/   \_\|_|  |____/ /_/   \_\|_|    |_|       |____/  \___/  |_|
echo.
echo                             E M P R E S A R I A L   v 1.4.3
echo.
echo [INFO] Iniciando sistema...
echo.
echo [##################################################] 100%%
echo.

call npm start
pause
