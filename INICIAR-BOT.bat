@echo off
setlocal EnableDelayedExpansion
color 0a
mode con: cols=120 lines=35

chcp 65001 >nul

echo Comprobando Node.js...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no esta instalado.
    pause
    exit /b
)

:: Efecto Matrix
for /L %%A in (1,1,30) do (
    set "line="
    for /L %%B in (1,1,120) do (
        set /a "rand=!random! %% 2"
        set "line=!line!!rand!"
    )
    echo !line!
)
timeout /t 1 /nobreak >nul
cls

echo.
echo  _       __          __           ___               ____        __
echo ^| ^|     / /_  __    / /_____     /   ^|  ____  ____ / __ \____  / /_
echo ^| ^| /^| / / / / /   / __/ __ \   / /^| ^| / __ \/ __ \ / / / __ \/ __/
echo ^| ^|/^| / /_/ /   / /_/ /_/ /  / ___ ^|/ /_/ / /_/ / /_/ / /_/ / /_
echo ^|__/^|__/\__, /    \__/\____/  /_/  ^|_^| .___/\____/_____/\____/\__/
echo        /____/                       /_/
echo.
echo.

if not exist "node_modules\" (
    echo Instalando dependencias...
    npm install
)

echo Iniciando...
npm start
pause
