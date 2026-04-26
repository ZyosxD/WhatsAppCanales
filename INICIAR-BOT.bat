@echo off
chcp 65001 >nul
title WHATSAPP BOT v1.4.3
color 0a
mode con: cols=120 lines=35

:: Efecto Matrix
echo.
echo    ██╗    ██╗██╗  ██╗ █████╗ ████████╗███████╗ █████╗ ██████╗ ██████╗
echo    ██║    ██║██║  ██║██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔══██╗██╔══██╗
echo    ██║ █╗ ██║███████║███████║   ██║   ███████╗███████║██████╔╝██████╔╝
echo    ██║███╗██║██╔══██║██╔══██║   ██║   ╚════██║██╔══██║██╔═══╝ ██╔═══╝
echo    ╚███╔███╔╝██║  ██║██║  ██║   ██║   ███████║██║  ██║██║     ██║
echo     ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝
echo.
echo ======================================================================
echo                  BOT EMPRESARIAL - INICIANDO SISTEMA
echo ======================================================================
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [X] ERROR: Node.js no esta instalado. Por favor, instala Node.js v18+.
    pause
    exit
)

if not exist "node_modules\" (
    echo [*] Instalando dependencias por primera vez...
    call npm install
)

echo [*] Iniciando el Bot de WhatsApp...
echo.
npm start
pause
