#!/bin/bash

# Colores
VERDE="\033[0;32m"
ROJO="\033[0;31m"
CYAN="\033[0;36m"
AMARILLO="\033[0;33m"
NC="\033[0m"

# Función efecto Matrix
matrix_effect() {
    clear
    echo -e "${VERDE}"
    for i in {1..20}; do
        line=""
        for j in {1..60}; do
            line="$line $((RANDOM%2))"
        done
        echo "$line"
        sleep 0.05
    done
    clear
    echo -e "${NC}"
}

matrix_effect

echo -e "${VERDE}"
echo "   ██╗    ██╗██╗  ██╗ █████╗ ████████╗███████╗ █████╗ ██████╗ ██████╗ "
echo "   ██║    ██║██║  ██║██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔══██╗██╔══██╗"
echo "   ██║ █╗ ██║███████║███████║   ██║   ███████╗███████║██████╔╝██████╔╝"
echo "   ██║███╗██║██╔══██║██╔══██║   ██║   ╚════██║██╔══██║██╔═══╝ ██╔═══╝ "
echo "   ╚███╔███╔╝██║  ██║██║  ██║   ██║   ███████║██║  ██║██║     ██║     "
echo "    ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝     "
echo -e "${NC}"
echo -e "${CYAN}                       BOT EMPRESARIAL v1.4.3${NC}\n"

if ! command -v node &> /dev/null; then
    echo -e "${ROJO}[ERROR] Node.js no está instalado.${NC}"
    echo -e "Instálalo usando: ${AMARILLO}sudo apt install nodejs npm${NC} (Ubuntu/Debian) o ${AMARILLO}brew install node${NC} (Mac)"
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo -e "${CYAN}[INFO] Instalando dependencias por primera vez...${NC}"
    npm install
fi

echo -e "${CYAN}[INFO] Iniciando sistema...${NC}"
node src/index.js
