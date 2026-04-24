#!/bin/bash
# Script de inicio para Linux/Mac

# Matrix effect simplified
matrix_effect() {
    echo -e "\033[32m"
    echo "    WHATSAPP BOT EMPRESARIAL"
    echo "    ------------------------"
    echo -e "\033[0m"
}

matrix_effect
echo "Iniciando sistema..."

if ! command -v node &> /dev/null
then
    echo "Node.js no esta instalado. Por favor instale usando apt/brew."
    return 1 2>/dev/null || true
fi

if [ ! -d "node_modules" ]; then
    echo "Instalando dependencias..."
    npm install
fi

echo "Lanzando Bot..."
node src/index.js
