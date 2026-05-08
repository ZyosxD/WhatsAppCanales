#!/bin/bash
# Whatsapp Bot Launcher

function matrix_effect() {
    echo -e "\033[32m"
    echo "=============================================================="
    echo "                 WHATSAPP BOT EMPRESARIAL"
    echo "                       v1.4.3"
    echo "=============================================================="
    echo -e "\033[0m"
}

matrix_effect

if ! command -v node &> /dev/null
then
    echo -e "\033[31m[ERROR] Node.js no está instalado. Usa apt o brew para instalarlo.\033[0m"
    exit
fi

if [ ! -d "node_modules" ]; then
    echo -e "\033[33mInstalando dependencias...\033[0m"
    npm install
fi

echo -e "\033[36mIniciando Bot...\033[0m"
npm start
