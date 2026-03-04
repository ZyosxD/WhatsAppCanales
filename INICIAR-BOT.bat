@echo off
mode con: cols=120 lines=35
color 0a

echo.
echo ======================================================================
echo    WHATSAPP BOT EMPRESARIAL v1.4.3
echo ======================================================================
echo.

:: MATRIX EFFECT
setlocal enabledelayedexpansion
for /l %%i in (1,1,20) do (
    set "line="
    for /l %%j in (1,1,80) do (
        set /a "rand=!random! %% 2"
        set "line=!line!!rand!"
    )
    echo !line!
)
timeout /t 1 >nul
echo.

node -v >nul 2>&1
if %errorlevel% neq 0 (
  echo ERROR: Node.js no esta instalado. Por favor instala Node.js 18+
  pause
  exit
)

if not exist "node_modules\" (
  echo Instalando dependencias...
  npm install
)

echo Iniciando Bot...
npm start
