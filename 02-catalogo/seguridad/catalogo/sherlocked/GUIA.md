# Sherlocked · Guía técnica

Ficha del lote E3-02 de EVOL Tool Atlas. Proyecto con un único commit `f190c2bd062d` (2014-10-30); sin releases. Fuentes consultadas el 2026-11-26.

Convención de procedencia:

- **[Upstream]** tomado del README del repositorio `elfmaster/sherlocked`.
- **[Upstream-código]** derivado del código fuente (`sherlocked.c`, `stub.c`, `Makefile`).
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se compiló ni ejecutó en el Atlas.

## Identidad del proyecto

- Repositorio vigente: https://github.com/elfmaster/sherlocked (no archivado). El README se encabeza como «Sherlocked v3. by elfmaster ... 2014 from Bitlackeys».
- El repositorio tiene un único commit (`f190c2bd062d`, 2014-10-30), sin releases ni etiquetas. El valor histórico del inventario `1.f190c2b` corresponde a ese commit.
- No hay archivo de licencia; la API de GitHub devuelve licencia nula para el repositorio. El reuso queda jurídicamente indeterminado.

## Requisitos

- Un entorno Linux de 64 bits (x86-64): el código usa estructuras ELF de 64 bits y `ptrace`.
- Herramientas de compilación C (`gcc`, `make`) y `glibc`.
- En la máquina donde se ejecute el binario resultante, el intérprete de destino indicado al empaquetar (por ejemplo `/bin/bash` o `/usr/bin/python3`).

## Dependencias

- `gcc` y `make` para compilar [Upstream-código, `Makefile`].
- La biblioteca C del sistema como dependencia de ejecución [Upstream-código].
- El stub se enlaza de forma estática (`gcc -g -static stub.c md5.c -o stub`).

## Instalación

Compilación desde el repositorio [Upstream]:

```bash
git clone https://github.com/elfmaster/sherlocked.git
cd sherlocked
make
```

`make` construye, según el `Makefile` [Upstream-código], el stub estático (`stub`), el empaquetador (`sherlocked`), `utils/stripx` y `utils/gen_shellcode`. No hay objetivo `install`: los binarios quedan en el directorio del repositorio.

## Plataformas

- Sin lista oficial de plataformas soportadas.
- Inferencia [Upstream-código]: Linux x86-64, porque el código solo maneja estructuras `Elf64_*` y usa `ptrace`.
- No se declara soporte para Windows, macOS ni BSD.

## Verificación

Tras `make`, comprobar que los binarios existen y que la invocación sin argumentos imprime el modo de uso [Upstream-código, `sherlocked.c`]:

```bash
ls -l sherlocked stub
./sherlocked
```

Con menos de cuatro argumentos, `sherlocked` escribe `Usage: ./sherlocked <infile> <outfile> <key> <interpreter> [-r]` y termina.

## Configuración

No hay archivos de configuración. El comportamiento se fija por completo con los argumentos de línea de comandos [Upstream]:

- `<key>`: cadena usada como clave del cifrado XOR.
- `<interpreter>`: ruta absoluta del intérprete que recibirá el script al ejecutar el binario (por ejemplo `/bin/bash`).
- `-r`: cambia el modo de la clave, que deja de guardarse en el binario y se pide al ejecutarlo.

El stub usa internamente la ruta temporal `/tmp/.sherlocked.script.123xyz` para el script descifrado [Upstream-código, `stub.c`].

## Primer uso

Secuencia mínima en una máquina virtual de laboratorio [Propuesto, a partir del README]:

```bash
printf '#!/bin/bash\necho "hola desde un script empaquetado"\n' > demo.sh
./sherlocked demo.sh demo.elf claveDemo /bin/bash
chmod +x demo.elf
./demo.elf
```

El binario `demo.elf` descifra el script en un archivo temporal, lo pasa a `/bin/bash` y borra el temporal al terminar.

## Comandos

Formato general [Upstream]:

```bash
./sherlocked <infile> <outfile> <key> <interpreter> [-r]
```

- `./sherlocked script.py out.elf miClave /usr/bin/python3`: empaqueta `script.py`; la clave queda cifrada dentro del binario y no se pide al ejecutar.
- `./sherlocked script.sh out.elf miClave /bin/bash -r`: con `-r`, el usuario debe aportar la clave al ejecutar (`./out.elf miClave`).
- Restricción documentada: un binario protegido con `-r` no acepta argumentos de línea de comandos para el script, porque la línea se reserva para la clave.

## Entradas

- Un archivo de script de cualquier intérprete (`<infile>`).
- Una clave de cifrado (`<key>`).
- La ruta de un intérprete válido (`<interpreter>`).

## Salidas

- Un ejecutable ELF x86-64 (`<outfile>`) que contiene el script cifrado.
- Al ejecutarse, la salida es la del propio script a través del intérprete indicado.

## Errores y solución de problemas

- `Usage: ...`: se invocó con menos de cuatro argumentos; completar `<infile> <outfile> <key> <interpreter>`.
- `Unable to open/validate interpreter`: la ruta del intérprete no existe o no es un ELF válido [Upstream-código, `sherlocked.c`].
- Un binario creado con `-r` que no recibe la clave no ejecuta el script; aportar la clave como primer argumento.
- Errores de compilación por `ptrace` o cabeceras ELF suelen indicar un sistema que no es Linux x86-64.

## Advertencias

- El empaquetado y la ofuscación **no** son medidas de seguridad: el cifrado es un XOR con clave repetida y la antidepuración por `ptrace` se evita con facilidad. No deben usarse para proteger secretos.
- El stub escribe el script descifrado en texto claro en `/tmp` antes de ejecutarlo; cualquier proceso con acceso a ese archivo durante esa ventana puede leerlo.
- Empaquetar código ajeno u ofuscar binarios puede ser una técnica de evasión; usar la herramienta solo sobre scripts propios y en laboratorio aislado, con autorización.
- No ejecutar binarios empaquetados de origen desconocido.

## Referencias

- Repositorio: https://github.com/elfmaster/sherlocked
- README: https://github.com/elfmaster/sherlocked/blob/master/README
- Código del empaquetador: https://github.com/elfmaster/sherlocked/blob/master/sherlocked.c
- Código del stub: https://github.com/elfmaster/sherlocked/blob/master/stub.c

## Limitaciones

- Proyecto de 2014 con un único commit; sin mantenimiento ni releases.
- Sin archivo de licencia; el reuso queda jurídicamente indeterminado.
- Solo se ha verificado código y empaquetado; no se compiló ni ejecutó la herramienta en el Atlas, así que el comportamiento descrito procede de la lectura del código y del README.
- El soporte de arquitectura es una inferencia; no hay una matriz de plataformas publicada por el autor.
