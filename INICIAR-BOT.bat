@echo off
chcp 65001 >nul
color 0a
mode con: cols=120 lines=35
title WHATSAPP BOT EMPRESARIAL v1.4.3

:matrix
cls
echo 01010100 01101000 01100101 00100000 01001101 01100001 01110100 01110010 01101001 01111000
echo =======================================================================================
echo        __          __  _           _           _               ____        _
echo        \ \        / / | |         | |         | |             |  _ \      | |
echo         \ \  /\  / /__| |__  ___  | |_ ___    | |__   ___ | |_| |_) | ___ | |_
echo          \ \/  \/ / _ \ '_ \/ __| | __/ __|   | '_ \ / _ \| __|  _ < / _ \| __|
echo           \  /\  /  __/ | | \__ \ | |_\__ \   | |_) | (_) | |_| |_) | (_) | |_
echo            \/  \/ \___|_| |_|___/  \__|___/   |_.__/ \___/ \__|____/ \___/ \__|
echo =======================================================================================
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado. Por favor instalalo antes de continuar.
    pause
    goto :eof
)

echo Iniciando instalacion de dependencias...
call npm install
echo [ OK ] Dependencias instaladas.

echo.
echo ==============================
echo   INICIANDO SISTEMA...
echo ==============================
echo [████████████████████████████] 100%%
echo.

node src/index.js
pause
