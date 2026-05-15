# Whatsapp Bot Empresarial v1.4.3

Bot de WhatsApp completo para automatización, reenvío de canales, captación de leads y atención al cliente.

## Características

- **Distribución de contenido**: Reenvío automático de canales a grupos.
- **Respuestas automáticas**: Menú interactivo y detección de palabras clave.
- **Captura de Leads**: Formularios conversacionales.
- **Anti-Ban**: Sistema de protección con oleadas y pausas.
- **Control Humano**: Pausas automáticas de 7 días al capturar un lead y notificaciones al admin.
- **Reportes**: Estadísticas diarias automáticas.
- **Mensajes Programados**: Envía mensajes a una hora y fecha en específico.

## Requisitos

- Node.js v18 o superior.
- Una cuenta de WhatsApp vinculada.

## Instalación

1. Clonar o descargar el repositorio.
2. Copiar `.env.example` a `.env` y configurar:
   ```bash
   cp .env.example .env
   ```
3. Editar `.env` con tu zona horaria y número de admin.
4. Ejecutar el launcher:
   - Windows: Doble clic en `INICIAR-BOT.bat`
   - Linux/Mac: `./iniciar-bot.sh`

## Estructura

- `src/`: Código fuente.
- `data/`: Datos persistentes (JSON).
- `logs/`: Registros de actividad.
- `tests/`: Pruebas unitarias.

## Soporte

Desarrollado por Zyos Matt (www.ZyosDigital.com).
