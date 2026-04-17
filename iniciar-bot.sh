#!/bin/bash

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

matrix_effect() {
    echo -e "${GREEN}"
    for i in {1..10}; do
        line=""
        for j in {1..80}; do
            line="$line$((RANDOM % 2))"
        done
        echo "$line"
        sleep 0.05
    done
    echo -e "${NC}"
}

clear
matrix_effect

echo -e "${GREEN} _       __ _   _    _  _____  ____    _    ____  ____    ____  ___  _____ ${NC}"
echo -e "${GREEN}| |     / /| | | |  / \\|_   _|/ ___|  / \\  |  _ \\|  _ \\  | __ )/ _ \\|_   _|${NC}"
echo -e "${GREEN}| | /| / / | |_| | / _ \\ | |  \\___ \\ / _ \\ | |_) | |_) | |  _ \\ | | | | |  ${NC}"
echo -e "${GREEN}| |/ |/ /  |  _  |/ ___ \\| |   ___) / ___ \\|  __/|  __/  | |_) | |_| | | |  ${NC}"
echo -e "${GREEN}|___/___/  |_| |_/_/   \\_\\_|  |____/_/   \\_\\_|   |_|     |____/ \\___/  |_|  ${NC}"
echo ""
echo -e "${CYAN}==============================================================================${NC}"
echo -e "${CYAN}                     INICIALIZANDO SISTEMA v1.4.3${NC}"
echo -e "${CYAN}==============================================================================${NC}"
echo ""

if ! command -v node &> /dev/null; then
    echo -e "${RED}[ERROR] Node.js no esta instalado.${NC}"
    echo -e "${YELLOW}Por favor instala Node.js v18+. (ej: sudo apt install nodejs o brew install node)${NC}"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}[INFO] Instalando dependencias por primera vez...${NC}"
    npm install
fi

echo -e "${GREEN}[INFO] Iniciando Bot...${NC}"
npm start
