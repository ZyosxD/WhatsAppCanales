#!/bin/bash

# Colores
VERDE='\033[0;32m'
ROJO='\033[0;31m'
CYAN='\033[0;36m'
AMARILLO='\033[1;33m'
NC='\033[0m' # No Color

matrix_effect() {
    echo -e "${VERDE}"
    for i in {1..30}; do
        for j in {1..80}; do
            # Random 0 or 1
            if [ $((RANDOM % 2)) -eq 0 ]; then
                echo -n "0"
            else
                echo -n "1"
            fi
        done
        echo ""
        sleep 0.05
    done
    echo -e "${NC}"
}

echo -e "${CYAN}Comprobando requisitos...${NC}"
if ! command -v node &> /dev/null
then
    echo -e "${ROJO}Node.js no está instalado.${NC}"
    echo -e "Instala Node.js 18+ con: ${AMARILLO}sudo apt install nodejs npm${NC} (o usa NVM o brew)"
    exit 1
fi

matrix_effect

echo -e "${VERDE}"
cat << "EOF"
 _       __          __           ___               ____        __
| |     / /_  __    / /_____     /   |  ____  ____ / __ \____  / /_
| | /| / / / / /   / __/ __ \   / /| | / __ \/ __ \ / / / __ \/ __/
| |/ |/ / /_/ /   / /_/ /_/ /  / ___ |/ /_/ / /_/ / /_/ / /_/ / /_
|__/|__/\__, /    \__/\____/  /_/  |_| .___/\____/_____/\____/\__/
       /____/                       /_/
EOF
echo -e "${NC}"

if [ ! -d "node_modules" ]; then
    echo -e "${AMARILLO}Instalando dependencias...${NC}"
    npm install
fi

echo -e "${CYAN}Iniciando el bot...${NC}"
npm start
