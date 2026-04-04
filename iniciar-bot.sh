#!/bin/bash

# Función para efecto Matrix simple
matrix_effect() {
    echo -e "\e[32m"
    echo "==============================================================================="
    echo "                          WHATSAPP BOT EMPRESARIAL                             "
    echo "==============================================================================="
    echo -e "\e[0m"
}

matrix_effect

if ! command -v node &> /dev/null
then
    echo -e "\e[31m[ERROR]\e[0m Node.js no está instalado."
    echo "Para instalar en Ubuntu/Debian:"
    echo "curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -"
    echo "sudo apt-get install -y nodejs"
fi

if [ ! -d "node_modules" ]; then
    echo -e "\e[33mInstalando dependencias...\e[0m"
    npm install
fi

echo -e "\e[36mIniciando Bot...\e[0m"
node src/index.js
