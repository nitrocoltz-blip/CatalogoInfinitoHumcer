# Catálogo Infinito Humcer

Aplicación React para consultar la biblioteca de juegos y planificar streams.

## Desarrollo local

```bash
npm ci
npm run dev
```

## Publicación en GitHub Pages

El workflow de GitHub Actions construye y publica `dist` al hacer push a `main`.
En el repositorio, configura **Settings → Pages → Build and deployment → Source → GitHub Actions**.

## Administración

La primera vez, el administrador crea una identificación y contraseña localmente. Los juegos y
eventos se conservan en el navegador. Para sincronizar cambios al repositorio, conecta GitHub desde
la aplicación con un token de acceso fino limitado al repositorio y con permiso **Contents: Read and
write**. El token solo permanece en memoria y no se guarda en el navegador.

GitHub Pages es hosting estático: el acceso local no ofrece autenticación de servidor ni protege
datos. No guardes credenciales ni tokens en el código fuente.
