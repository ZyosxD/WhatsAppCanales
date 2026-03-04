#!/bin/bash

GREEN='\03---0;32m'
NC='\033[0m' # No Color

echo -e "${GREEN}"
echo "======================================================================"
echo "    WHATSAPP BOT EMPRESARIAL v1.4.3"
echo "======================================================================"
echo -e "${NC}"

matrix_effect() {
    echo -e "${GREEN}"
    for i in {1..15}; do
        line=""
        for j in {1..60}; do
            line="${line}$((RANDOM%2)) "
        done
        echo "$line"
        sleep 0.05
    done
    echo -e "${NC}"
}
matrix_effect

if ! command -v node &> /dev/null
then
    echo "ERROR: Node.js no esta instalado. Por favor instala Node.js 18+"
    echo "Puedes instalarlo usando apt o nvm."
    exit
fi

if [ ! -d "node_modules" ]; then
    echo "Instalando dependencias..."
    npm install
fi

echo "Iniciando Bot..."
npm start
