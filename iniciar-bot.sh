#!/bin/bash
# WHATSAPP BOT EMPRESARIAL

# matrix effect
matrix_effect() {
    echo -e "\e[32m"
    for i in {1..5}; do
        echo -n "01010111 01001000 01000001 01010100 01010011 01000001 01010000 01010000 "
        sleep 0.1
        echo ""
    done
    echo -e "\e[0m"
}

matrix_effect

if ! command -v node &> /dev/null
then
    echo "[ERROR] Node.js no esta instalado."
    return 1
fi

if [ ! -d "node_modules" ]; then
    echo "[INFO] Instalando dependencias..."
    npm install
fi

echo "[INFO] Ejecutando el bot..."
node src/index.js
