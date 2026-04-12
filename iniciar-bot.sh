#!/bin/bash

# Colores
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

matrix_effect() {
    echo -e "${GREEN}"
    echo "==============================================================================="
    echo "    _       ___       ___  ___________  _____  ___  ____  ____   ____  ____  ____ "
    echo "   | |     / / /      / | |____   ____|/ ___/ /   | |    \|    \ | __ \| __ \|    \\"
    echo "   | | /| / / /_     /  |   / / / /    \__ \ / /| | |  __/|  __/| |_\ | |_\ |  __/|"
    echo "   | |/ |/ / __ \   / /| |  / / / /    ___/ // ___ || |   | |   |  __/ |  __/ |   |"
    echo "   |___/|__/_/ /_/  /_/ |_| /_/ /_/    /____//_/  |_|_|   |_|   |_|    |_|   |_|   |"
    echo "==============================================================================="
    echo -e "${NC}"
}

clear
matrix_effect
echo -e "${CYAN}Iniciando entorno virtual y verificando dependencias...${NC}\n"

# Verificar Node.js
if ! command -v node &> /dev/null
then
    echo -e "${RED}Error: Node.js no está instalado.${NC}"
    echo -e "${YELLOW}Para Ubuntu/Debian: sudo apt install nodejs npm${NC}"
    echo -e "${YELLOW}Para Mac: brew install node${NC}"
    exit 1
fi

# Instalar dependencias si no existen
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Instalando dependencias (node_modules)...${NC}"
    npm install
fi

echo -e "\n${GREEN}[MATRIX LOADING] 01010100 01101111 01100100 01101111 00100000 01101100 01101001 01110011 01110100 01101111${NC}\n"

echo -e "${CYAN}==================================${NC}"
echo -e "${GREEN}  Iniciando WhatsApp Bot v1.4.3...${NC}"
echo -e "${CYAN}==================================${NC}\n"

npm start
