#!/bin/bash

# Colores ANSI
VERDE='\033[0;32m'
ROJO='\033[0;31m'
CYAN='\033[0;36m'
AMARILLO='\033[1;33m'
NC='\033[0m' # No Color

function matrix_effect() {
    echo -e "${VERDE}01010101010101010101010101010101010101010101010101010101${NC}"
    echo -e "${VERDE}    WHATSAPP BOT EMPRESARIAL v1.4.3    ${NC}"
    echo -e "${VERDE}01010101010101010101010101010101010101010101010101010101${NC}"
}

clear
matrix_effect

echo -e "\n${CYAN}Verificando dependencias...${NC}"

if ! command -v node &> /dev/null
then
    echo -e "${ROJO}[ERROR] Node.js no está instalado.${NC}"
    echo -e "${AMARILLO}Ubuntu/Debian: sudo apt install nodejs npm${NC}"
    echo -e "${AMARILLO}Mac: brew install node${NC}"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${AMARILLO}Instalando dependencias...${NC}"
    npm install
fi

echo -e "\n${VERDE}Iniciando Bot...${NC}\n"
npm start
