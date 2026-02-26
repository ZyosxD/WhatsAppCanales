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
echo.
echo  Iniciando sistema...
echo.

:: Matrix Effect Loop
set loop=0
:matrix
set /a loop=%loop%+1
if %loop%==50 goto start_bot
echo %random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%
echo %random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%%random%
goto matrix

:start_bot
cls
echo.
echo  W H A T S A P P   B O T   E M P R E S A R I A L
echo.
echo           v1.4.3
echo.
echo  [INFO] Iniciando...
echo.

call npm start
pause
