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
echo ======================================================================
echo.
echo          W H A T S A P P   B O T   E M P R E S A R I A L
echo                       v1.4.3
echo.
echo ======================================================================
echo.

setlocal ENABLEDELAYEDEXPANSION
for /l %%i in (1,1,25) do (
    set "line="
    for /l %%j in (1,1,120) do (
        set /a "rand=!random! %% 2"
        set "line=!line!!rand!"
    )
    echo !line!
    ping -n 1 127.0.0.1 >nul
)
endlocal

cls
echo ======================================================================
echo.
echo          W H A T S A P P   B O T   E M P R E S A R I A L
echo                       v1.4.3
echo.
echo ======================================================================
echo.

echo [INFO] Iniciando sistema...
echo.
echo [=================================                 ] 66%%
ping -n 2 127.0.0.1 >nul
cls
echo ======================================================================
echo.
echo          W H A T S A P P   B O T   E M P R E S A R I A L
echo                       v1.4.3
echo.
echo ======================================================================
echo.
echo [INFO] Iniciando sistema...
echo.
echo [==================================================] 100%%
ping -n 2 127.0.0.1 >nul

call npm start
pause
