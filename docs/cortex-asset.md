# Recurso cortical

**Brain for Blender**, de Anderson Winkler (Brainder). Las superficies piales se reconstruyeron con FreeSurfer 5.2.0 a partir de 12 volúmenes de resonancia magnética adquiridos en el Research Imaging Institute de la University of Texas Health Science Center at San Antonio. Se usaron únicamente los archivos `rh.pial.obj` y `lh.pial.obj` de la descarga **Pial → Full hemispheres → OBJ**. [Ficha y atribución original](https://brainder.org/research/brain-for-blender/#license) · [Descarga original](https://s3.us-east-2.amazonaws.com/brainder/software/brain4blender/smallfiles/pial_Full_obj.tar.bz2)

La malla adaptada `src/brain/cortex.bin` se distribuye bajo la misma licencia que el recurso original, **Creative Commons Attribution-ShareAlike 3.0 Unported**. [Texto de la licencia](https://creativecommons.org/licenses/by-sa/3.0/legalcode)

## Adaptación

El script rota los ejes RAS, centra ambos hemisferios juntos y aplica una escala uniforme. Meshoptimizer simplifica cada hemisferio por separado, con un límite de error relativo de 0,003, y compacta sus índices sin soldar ambos componentes. La adaptación pasa de 579.114 a 36.794 triángulos y conserva 18.401 vértices.

La escena aplica una pasada de subdivisi?n de Loop al cargar el recurso. Los 73.541 v?rtices resultantes forman los puntos y las aristas de los tri?ngulos forman las conexiones. La red usa una selecci?n estable de aristas con normales similares y aten?a las concavidades. La superficie animada solo escribe profundidad para ocultar la red posterior.

Para regenerar el binario, descarga el archivo original, extrae el directorio `pial_Full_obj` y ejecuta con Node.js 24:

```powershell
node scripts/prepare-cortex.mjs ruta/al/pial_Full_obj
```

SHA-256 del archivo original: `b405015b9039bc0b0effb8947423b6c4ea9513406459feFD85e8f8b7c330ada2`.
