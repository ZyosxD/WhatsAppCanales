#!/bin/bash

# Colores
GREEN='\033[0;32m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

matrix_effect() {
    echo -e "${GREEN}"
    echo "$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM"
    echo "$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM$RANDOM"
    echo -e "${NC}"
}

matrix_effect
echo -e "${GREEN}"
echo "  W H A T S A P P   B O T   E M P R E S A R I A L"
echo "           v1.4.3"
echo -e "${NC}"

# Verificar Node
if ! command -v node &> /dev/null; then
    echo -e "${RED}[ERROR] Node.js no instalado.${NC}"
    echo "Instale Node.js 18+ usando: sudo apt install nodejs o brew install node para continuar."
else
    # Instalar dependencias
    if [ ! -d "node_modules" ]; then
        echo -e "${CYAN}[INFO] Instalando dependencias...${NC}"
        npm install
    fi

    # Iniciar
    echo -e "${GREEN}[START] Iniciando bot...${NC}"
    node src/index.js
fi
