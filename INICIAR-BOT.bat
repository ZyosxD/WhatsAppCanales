@echo off
chcp 65001 >nul
color 0a
mode con: cols=120 lines=35

echo ===============================================================================
echo     _       ___       ___  ___________  _____  ___  ____  ____   ____  ____  ____
echo    ^| ^|     / / /      / ^| ^|____   ____^|/ ___/ /   ^| ^|    \^|    \ ^| __ \^| __ \^|    \
echo    ^| ^| /^| / / /_     /  ^|   / / / /    \__ \ / /^| ^| ^|  __/^|  __/^| ^|_\ ^| ^|_\ ^|  __/^|
echo    ^| ^|/ ^|/ / __ \   / /^| ^|  / / / /    ___/ // ___ ^|^| ^|   ^| ^|   ^|  __/ ^|  __/ ^|   ^|
echo    ^|___/^|__/_/ /_/  /_/ ^|_^| /_/ /_/    /____//_/  ^|_^|_^|   ^|_^|   ^|_^|    ^|_^|   ^|_^|   ^|
echo ===============================================================================
echo.
echo Iniciando entorno virtual y verificando dependencias...
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: Node.js no está instalado. Por favor instala la version 18 o superior.
    pause
    exit
)

if not exist node_modules (
    echo Instalando dependencias (node_modules)...
    call npm install
)

echo.
echo [MATRIX LOADING] 01010100 01101111 01100100 01101111 00100000 01101100 01101001 01110011 01110100 01101111
echo.
echo ==================================
echo   Iniciando WhatsApp Bot v1.4.3...
echo ==================================
echo.

npm start

pause
