@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
color 0a
title WHATSAPP BOT EMPRESARIAL
mode con cols=120 lines=35

echo.
echo =========================================================
echo          WHATSAPP BOT EMPRESARIAL v1.4.3
echo =========================================================
echo.

set loopcount=0
:matrix_loop
set /a "loopcount+=1"
set line=
for /l %%A in (1,1,39) do (
    set /a "rand=!random!%%2"
    set "line=!line!!rand! "
)
echo !line!
if !loopcount! lss 10 goto matrix_loop

echo.
echo [INFO] Verificando instalacion de Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado. Descargue de https://nodejs.org/
    pause
    goto :eof
)

if not exist node_modules (
    echo [INFO] Instalando dependencias necesarias...
    call npm install
)

echo [INFO] Iniciando el servidor...
call npm run start
pause
