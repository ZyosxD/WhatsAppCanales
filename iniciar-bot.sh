#!/bin/bash

# Colores
GREEN='\033[0;32m'
CYAN='\033[0;36m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

matrix_effect() {
    clear
    echo -e "${GREEN}"
    for i in {1..20}; do
        str=""
        for j in {1..80}; do
            str="$str$(($RANDOM%2))"
        done
        echo -e "$str"
        sleep 0.05
    done
    clear
}

matrix_effect

echo -e "${GREEN}======================================================================${NC}"
echo -e "${YELLOW}         W H A T S A P P   B O T   E M P R E S A R I A L${NC}"
echo -e "${GREEN}                      v1.4.3${NC}"
echo -e "${GREEN}======================================================================${NC}"
echo ""

# Verificar Node
if ! command -v node &> /dev/null; then
    echo -e "${RED}[ERROR] Node.js no instalado.${NC}"
    echo "Instale Node.js 18+ para continuar."
    exit 1
fi

# Instalar dependencias
if [ ! -d "node_modules" ]; then
    echo -e "${CYAN}[INFO] Instalando dependencias...${NC}"
    npm install
fi

# Iniciar
echo -e "${GREEN}[START] Iniciando bot...${NC}"
npm start
