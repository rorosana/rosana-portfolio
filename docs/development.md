# Desarrollo local

## Requisitos

Instala Git y Node.js 24 LTS, que incluye npm. La configuración admite también Node.js 22 desde la versión 22.12. En Windows, descarga el instalador de [Node.js](https://nodejs.org/en/download) y abre una nueva terminal tras instalarlo para actualizar el PATH. Comprueba las versiones con:

```powershell
git --version
node --version
npm.cmd --version
```

## Instalar y arrancar

Desde la raíz del repositorio, en PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

Abre la dirección que muestra Vite en la terminal, normalmente `http://localhost:5173`. Los cambios en el código se reflejan al guardar.

`npm.cmd` ejecuta npm en PowerShell. En otras shells puedes usar `npm`.

### Arrancar con la copia local de Node.js 24

Si ya tienes la copia de Node.js en `.local-tooling/` y las dependencias instaladas, ejecuta desde la raíz del proyecto:

```powershell
& .\.local-tooling\node_modules\node\bin\node.exe .\node_modules\vite\bin\vite.js --host 127.0.0.1
```

El comando ejecuta Vite con ese Node.js directamente y deja el servidor accesible desde tu equipo. Abre la URL que imprime Vite, normalmente `http://127.0.0.1:5173/`. Para detenerlo, pulsa `Ctrl+C` en la terminal donde lo arrancaste.

## Comprobar y compilar

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview
```

`typecheck` comprueba los tipos sin generar archivos. `build` repite esa comprobación y genera el sitio estático en `dist/`. `preview` sirve esa compilación localmente para revisarla.

## Cómo encaja cada pieza

`index.html` es el punto de entrada de Vite. Carga `src/main.tsx`, que monta el componente React `App`. TypeScript comprueba el código antes de compilar y el módulo `App.module.css` limita los estilos del componente a sus clases. `package-lock.json` fija las versiones exactas que instala `npm ci`.

## Probar el cerebro

- Mueve el puntero sobre distintas zonas. Los puntos y sus conexiones se desplazan juntos cerca del puntero, y el cerebro gira ligeramente. Al salir de la escena, observa cómo recupera su postura.
- Prueba con una ventana estrecha y activa «Reducir movimiento» en el sistema para comprobar el encuadre y la vista estática.

La geometría se carga en `src/brain/geometry.ts` y la escena de React Three Fiber se monta en `src/brain/BrainScene.tsx`. Los puntos y las líneas usan los mismos datos de posición durante la deformación. Consulta la [procedencia y licencia de la corteza](cortex-asset.md) y el [brief del proyecto](project-brief.md).
