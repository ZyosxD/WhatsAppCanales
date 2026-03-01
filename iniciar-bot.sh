#!/bin/bash

# Colores
GREEN='\033[0;32m'
CYAN='\033[0;36m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m'

matrix_effect() {
    clear
    for i in {1..5}; do
        echo -e "${GREEN}$RANDOM $RANDOM $RANDOM $RANDOM $RANDOM $RANDOM $RANDOM $RANDOM $RANDOM${NC}"
        sleep 0.1
    done
    echo -e "${GREEN}"
    echo "  W H A T S A P P   B O T   E M P R E S A R I A L"
    echo "           v1.4.3"
    echo -e "${NC}"
}

matrix_effect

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
