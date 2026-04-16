@echo off
chcp 65001 >nul
color 0a
mode con cols=120 lines=35
title WHATSAPP BOT EMPRESARIAL v1.4.3

:: Efecto Matrix Corto
setlocal enabledelayedexpansion
for /L %%i in (1,1,20) do (
    set "line="
    for /L %%j in (1,1,60) do (
        set /a "rand=!random!%%2"
        set "line=!line! !rand!"
    )
    echo !line!
)
cls

echo.
echo    ██╗    ██╗██╗  ██╗ █████╗ ████████╗███████╗ █████╗ ██████╗ ██████╗
echo    ██║    ██║██║  ██║██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔══██╗██╔══██╗
echo    ██║ █╗ ██║███████║███████║   ██║   ███████╗███████║██████╔╝██████╔╝
echo    ██║███╗██║██╔══██║██╔══██║   ██║   ╚════██║██╔══██║██╔═══╝ ██╔═══╝
echo    ╚███╔███╔╝██║  ██║██║  ██║   ██║   ███████║██║  ██║██║     ██║
echo     ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝
echo.
echo                        BOT EMPRESARIAL v1.4.3
echo.
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado. Por favor instálalo desde nodejs.org
    pause
    exit /b
)

if not exist "node_modules" (
    echo [INFO] Instalando dependencias por primera vez...
    call npm install
)

echo [INFO] Iniciando sistema...
node src/index.js
pause
