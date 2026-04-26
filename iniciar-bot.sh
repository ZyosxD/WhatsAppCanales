#!/bin/bash
# Launcher para Linux/Mac

# Efecto Matrix simple
matrix_effect() {
    echo -e "\e[32m"
    echo "   ██╗    ██╗██╗  ██╗ █████╗ ████████╗███████╗ █████╗ ██████╗ ██████╗ "
    echo "   ██║    ██║██║  ██║██╔══██╗╚══██╔══╝██╔════╝██╔══██╗██╔══██╗██╔══██╗"
    echo "   ██║ █╗ ██║███████║███████║   ██║   ███████╗███████║██████╔╝██████╔╝"
    echo "   ██║███╗██║██╔══██║██╔══██║   ██║   ╚════██║██╔══██║██╔═══╝ ██╔═══╝ "
    echo "   ╚███╔███╔╝██║  ██║██║  ██║   ██║   ███████║██║  ██║██║     ██║     "
    echo "    ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝     "
    echo -e "\e[0m"
}

clear
matrix_effect
echo -e "\e[36m======================================================================\e[0m"
echo -e "\e[36m                 BOT EMPRESARIAL - INICIANDO SISTEMA                  \e[0m"
echo -e "\e[36m======================================================================\e[0m"
echo ""

if ! command -v node &> /dev/null
then
    echo -e "\e[31m[X] ERROR: Node.js no esta instalado.\e[0m"
    echo "Instalalo con: sudo apt install nodejs o via nvm"
    exit
fi

if [ ! -d "node_modules" ]; then
    echo -e "\e[33m[*] Instalando dependencias por primera vez...\e[0m"
    npm install
fi

echo -e "\e[32m[*] Iniciando el Bot de WhatsApp...\e[0m"
echo ""
npm start
