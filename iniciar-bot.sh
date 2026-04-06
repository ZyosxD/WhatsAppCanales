#!/bin/bash

# Colores
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

matrix_effect() {
    echo -e "${GREEN}"
    echo "101010101010101010101010101010101010"
    echo "0101010101 WHATSAPP BOT 010101010101"
    echo "101010101010101010101010101010101010"
    echo -e "${NC}"
}

matrix_effect

if ! command -v node &> /dev/null
then
    echo -e "${RED}[ERROR] Node.js no esta instalado.${NC}"
    echo -e "${YELLOW}Por favor, instalalo usando apt o brew.${NC}"
    return 1 2>/dev/null || true
fi

if [ ! -d "node_modules" ]; then
    echo -e "${CYAN}Instalando dependencias...${NC}"
    npm install
fi

echo -e "${GREEN}Iniciando Bot...${NC}"
node src/index.js
