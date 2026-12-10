# Convenciones de rosana-portfolio

- Consulta [el brief](docs/project-brief.md) antes de cambiar el diseño o la interacción.
- Trabaja en la rama indicada por Rosana. Revisa el estado de Git y conserva el historial y los cambios existentes. Deja los cambios sin commit cuando se solicite.
- Escribe la interfaz en inglés. Usa React, TypeScript estricto y CSS Modules para estilos de componentes. Reserva el CSS global para los estilos base.
- Mantén el contenido y los recursos en el repositorio. Usa npm y conserva `package-lock.json` al cambiar dependencias.
- Ejecuta `npm run typecheck` y `npm run build` antes de entregar cambios de código. Explica las decisiones técnicas en español.

## Responsabilidades

- **Coordinación**. Define el alcance y las interfaces entre tareas, asigna archivos distintos a los agentes cuando haya trabajo independiente útil e integra sus resultados. Acuerda los cambios a archivos compartidos antes de editarlos y hazlos en secuencia.
- **Gráficos 3D**. Implementa la escena con Three.js, React Three Fiber y drei. Mantén juntos los puntos y las líneas durante la deformación, libera recursos al desmontar la escena y comprueba el rendimiento.
- **Frontend**. Mantén la navegación y el contenido en HTML semántico con React y CSS Modules. Integra los eventos de la escena y coordina las transiciones con GSAP.
- **QA y accesibilidad**. Verifica tipos, compilación y navegación con teclado, tacto y puntero. Comprueba el foco, el contraste, el movimiento reducido y el acceso al contenido sin WebGL cuando se incorpore la escena.
- **Seguridad**. Revisa dependencias y procedencia de recursos. Mantén credenciales y datos privados fuera del código, Git y la compilación, incluidas las variables públicas de Vite.
