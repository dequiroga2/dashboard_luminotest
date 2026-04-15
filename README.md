# LUMINOTEST Dashboard

Dashboard interno en Next.js 16 para catalogos, cotizaciones, muestras y gestion de usuarios/permisos.

## Requisitos

- Node.js 20+
- npm 10+
- Base de datos MySQL accesible

## Desarrollo local

```bash
npm install
npm run dev
```

## Variables de entorno

1. Copia `.env.example` a `.env` para local o `.env.production` para servidor.
2. Completa los valores reales.

Variables minimas obligatorias para el dashboard:

- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `JWT_SECRET`

Variables recomendadas en produccion:

- `NODE_ENV=production`
- `PORT=3010`
- `PDF_SERVER_URL` (si usas generacion de PDF)
- `DB_SSL_MODE=required`
- `DB_SSL_INSECURE=false`
- `DB_SSL_CA` (si tu proveedor DB lo requiere)

## Publicar a GitHub (sin filtrar secretos)

Este repositorio ya ignora `.env*`, `node_modules`, `.next`, logs y archivos locales.

1. Inicializa git (si aun no lo hiciste):

```bash
git init
git add .
git commit -m "Initial commit: luminotest dashboard"
```

2. Crea un repo vacio en GitHub (sin README).

3. Enlaza y sube:

```bash
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git branch -M main
git push -u origin main
```

## Clonar en el droplet (ruta aislada)

```bash
sudo mkdir -p /opt/luminotest-dashboard
cd /opt/luminotest-dashboard
sudo git clone https://github.com/TU_USUARIO/TU_REPO.git .
npm ci
npm run build
```

## Ejecucion en produccion

1. Crear `/opt/luminotest-dashboard/.env.production`
2. Levantar servicio systemd dedicado
3. Exponer solo con un bloque Nginx nuevo para el subdominio del dashboard

Esto evita afectar otras apps existentes en el mismo droplet.
