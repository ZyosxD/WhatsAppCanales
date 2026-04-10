#!/bin/bash
# Launcher for Mac/Linux with Matrix effect

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

matrix_effect() {
    clear
    echo -e "${GREEN}"
    echo "01010100 01101000 01100101 00100000 01001101 01100001 01110100 01110010 01101001 01111000"
    echo "======================================================================================="
    echo "       __          __  _           _           _               ____        _   "
    echo "       \ \        / / | |         | |         | |             |  _ \      | |  "
    echo "        \ \  /\  / /__| |__  ___  | |_ ___    | |__   ___ | |_| |_) | ___ | |_ "
    echo "         \ \/  \/ / _ \ '_ \/ __| | __/ __|   | '_ \ / _ \| __|  _ < / _ \| __|"
    echo "          \  /\  /  __/ | | \__ \ | |_\__ \   | |_) | (_) | |_| |_) | (_) | |_ "
    echo "           \/  \/ \___|_| |_|___/  \__|___/   |_.__/ \___/ \__|____/ \___/ \__|"
    echo "======================================================================================="
    echo -e "${NC}"
}

matrix_effect

if ! command -v node &> /dev/null
then
    echo -e "${RED}[ERROR] Node.js no está instalado.${NC}"
    echo "Instálalo con: sudo apt install nodejs npm (Ubuntu) o brew install node (Mac)"
    return 1 2>/dev/null || true
fi

echo -e "${CYAN}Iniciando instalación de dependencias...${NC}"
npm install
echo -e "${GREEN}[ OK ] Dependencias instaladas.${NC}"

echo -e "\n${YELLOW}==============================${NC}"
echo -e "${YELLOW}  INICIANDO SISTEMA...${NC}"
echo -e "${YELLOW}==============================${NC}"
echo -e "${GREEN}[████████████████████████████] 100%${NC}\n"

node src/index.js
