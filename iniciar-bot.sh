#!/bin/bash

# Colores
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Función para efecto Matrix simple
matrix_effect() {
    echo -e "${GREEN}Iniciando sistema...${NC}"
    for i in {1..10}; do
        printf "${GREEN}%s${NC}" $(head -c 100 /dev/urandom | tr -dc '0-9a-zA-Z' | head -c 50)
        echo ""
        sleep 0.1
    done
    clear
}

matrix_effect

echo -e "${CYAN}"
echo "  _      __  __  __   ___   ______  ____   ___    ____   ____    ____  ____  ______ "
echo " | | /| / / / / / /  / _ | /_  __/ / __/  / _ |  / __ \ / __ \  / __ )/ __ \/_  __/ "
echo " | |/ |/ / / /_/ /  / __ |  / /   _\ \   / __ | / /_/ // /_/ / / __  / / / / / /    "
echo " |__/|__/  \____/  /_/ |_| /_/   /___/  /_/ |_|/ .___// .___/ /_/ /_/\____/ /_/     "
echo "                                                /_/    /_/                          "
echo -e "${NC}\n"

if ! command -v node &> /dev/null
then
    echo -e "${RED}[ERROR] Node.js no está instalado.${NC}"
    echo -e "Para instalar en Ubuntu/Debian: ${YELLOW}sudo apt install nodejs npm${NC}"
    echo -e "Para instalar en Mac: ${YELLOW}brew install node${NC}"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}[INFO] Instalando dependencias...${NC}"
    npm install
fi

echo -e "${GREEN}[INFO] Iniciando Bot...${NC}\n"
npm start