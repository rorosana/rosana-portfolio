# Brief de rosana-portfolio

Portfolio profesional de Rosana, desarrolladora Android/Kotlin. La web estará inicialmente en inglés y presentará su perfil, experiencia, proyectos, estudios e intereses. El cerebro será el punto de entrada a estas secciones.

## Dirección visual

- **Cerebro.** La infografía sirve de referencia para la silueta, los pliegues y la organización en regiones. La escena representa únicamente los dos hemisferios cerebrales, con pliegues estilizados. Quedan fuera el cerebelo, el tronco encefálico, la médula, los demás elementos anatómicos, los textos y la paleta de la infografía.
- **Hormiga.** Es la referencia principal del acabado. La estructura visible se compone permanentemente de puntos pequeños unidos por líneas finas sobre un fondo oscuro. El giro debe dejar ver el volumen tridimensional de ambos hemisferios y la profundidad de los pliegues.
- **Color y movimiento.** El estado habitual emplea blanco cálido. El color aparece durante la formación inicial y al destacar una región. La estructura mantiene un movimiento suave continuo y una rotación pausada.

## Interacción

Al acercar el puntero, los puntos y sus conexiones se desplazan cerca de él. Al alejarlo, regresan suavemente hacia sus posiciones de reposo mientras continúa el movimiento ambiental. Al activar una región se abre su sección en HTML. Un botón con icono y nombre accesible permite volver a la vista del cerebro.

La navegación por las secciones también debe funcionar con teclado y en pantallas táctiles. El contenido debe seguir disponible si la escena 3D no se puede mostrar. La escena debe respetar la preferencia del sistema de reducir el movimiento.

## Fases

1. **Preparación.** Montar la base técnica y una página mínima para verificar el arranque, la comprobación de tipos y la compilación.
2. **Primer prototipo 3D.** Validar la silueta en volumen, la lectura de los pliegues, el aspecto de puntos y líneas en movimiento, la rotación y la deformación local con recuperación suave. Comprobar la adaptación a pantallas pequeñas y a la preferencia de movimiento reducido.
3. **Regiones y secuencia de entrada.** Incorporar el color de las regiones, el acceso a contenido HTML y la vuelta a la escena. Añadir la explosión de partículas, su formación como cerebro en vista cenital y el giro final hacia una vista de perfil.

## Base técnica

React y TypeScript estructuran la interfaz, Vite sirve y compila el sitio, y CSS Modules mantiene los estilos junto a cada componente. Three.js se encarga del renderizado 3D, React Three Fiber integra la escena en React y drei aporta utilidades para la escena. GSAP coordina las transiciones. El sitio será estático, con contenido y recursos locales.
