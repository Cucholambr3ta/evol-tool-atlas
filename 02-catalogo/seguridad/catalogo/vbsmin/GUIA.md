# vbsmin · Guía técnica

Ficha del lote E3-02 de EVOL Tool Atlas. Release documentada: **1.2.0** (publicada 2026-01-02). Fuentes consultadas el 2026-11-26.

Convención de procedencia:

- **[Upstream]** tomado de la documentación oficial en https://noraj.github.io/vbsmin/.
- **[Upstream-código]** derivado del código de `noraj/vbsmin` (`lib/vbsmin.rb`, `bin/vbsmin`, `vbsmin.gemspec`).
- **[Distribución]** tomado de RubyGems o de Repology.
- **[Propuesto]** ejemplo redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Identidad del proyecto

- Repositorio vigente: https://github.com/noraj/vbsmin (licencia MIT, no archivado), de Alexandre ZANNI (noraj).
- Documentación oficial: https://noraj.github.io/vbsmin/. Gema: https://rubygems.org/gems/vbsmin.
- Última release `v1.2.0` (2026-01-02); último commit en `master` `b7ed65a4cb8b` (2026-11-22). El valor histórico del inventario `v1.2.0.r34.gf907829` es una cadena `git describe` (etiqueta 1.2.0, 34 commits por encima, cabeza `f907829`).

## Requisitos

- Un intérprete de Ruby compatible: `master` exige Ruby `>= 3.3`; la gema 1.2.0 publicada declara `>= 3.2, < 5.0`.
- Gestor de paquetes `gem` (incluido con Ruby).
- Para instalar desde git: además `bundler` y `git`.

## Dependencias

Según `vbsmin.gemspec` [Upstream-código]:

- `docopt` (`~> 0.6`): análisis de argumentos de la CLI.
- `paint` (`~> 2.2`): color en la salida de la CLI.

Ambas se resuelven automáticamente al instalar la gema.

## Instalación

Desde RubyGems [Upstream]:

```bash
gem install vbsmin
```

Desde el código, construyendo la gema [Upstream]:

```bash
git clone https://github.com/noraj/vbsmin.git
cd vbsmin
gem install bundler
bundle install
gem build vbsmin.gemspec
gem install vbsmin-1.2.0.gem
```

Repology registra además el empaquetado de `vbsmin` en repositorios de software [Distribución].

## Plataformas

- No hay una lista oficial de sistemas operativos; es una gema de Ruby multiplataforma en el sentido de que funciona donde esté la versión de Ruby requerida.
- Requisito de Ruby: `>= 3.3` en `master`, `>= 3.2, < 5.0` en la gema 1.2.0 [Upstream-código, Distribución].
- Repology agrega su empaquetado en repositorios de software (RubyGems y otros) [Distribución].

## Verificación

Tras instalar, comprobar la versión y la ayuda [Upstream]:

```bash
vbsmin --version
vbsmin --help
```

`--version` muestra `1.2.0` para la release actual y `--help` imprime el uso (`vbsmin [options] <filepath>`).

## Configuración

No hay archivos de configuración. El comportamiento se controla con opciones de línea de comandos [Upstream, `docs/pages/usage.md`]:

- `--no-color`: desactiva el color de la salida.
- `--debug`: muestra los argumentos analizados.
- `-h, --help` y `--version`.

Como biblioteca, se configura instanciando la clase y llamando a `minify` [Upstream-código]:

```ruby
require 'vbsmin'
vm = VBSMin.new
vm.minify('samples/features.vbs')
```

## Primer uso

Minificar un archivo de ejemplo del propio repositorio [Upstream]:

```bash
vbsmin samples/features.vbs
```

La herramienta crea `samples/features.min.vbs` e informa del tamaño original, el minificado y el ahorro. Para comparar la transformación [Propuesto]:

```bash
diff -u samples/features.vbs samples/features.min.vbs
```

## Comandos

Formato general [Upstream]:

```bash
vbsmin [options] <filepath>
```

- `vbsmin script.vbs`: minifica `script.vbs` y escribe `script.min.vbs`.
- `vbsmin --no-color script.vbs`: igual, sin color en el informe de tamaños.
- `vbsmin --debug script.vbs`: muestra los argumentos analizados antes de minificar.
- `vbsmin --version` y `vbsmin --help`: versión y ayuda.

## Entradas

- Un archivo con extensión `.vbs` (`<filepath>`). El código aborta con `Not a .vbs file` si la extensión no es `.vbs` [Upstream-código, `lib/vbsmin.rb`].

## Salidas

- Un archivo `<nombre>.min.vbs` con el VBScript minificado.
- En la CLI, un informe con el tamaño original, el minificado y el ahorro en bytes.
- Como biblioteca, los atributos `input_size`, `output_size`, `diff_size`, `original_filepath` y `min_filepath`.

## Errores y solución de problemas

- `Not a .vbs file`: el archivo de entrada no tiene extensión `.vbs`; renombrar o indicar el archivo correcto.
- Error de versión de Ruby al instalar: la gema exige `>= 3.2` (o `>= 3.3` desde master); actualizar Ruby o usar un gestor como rbenv/ASDF.
- Salida inesperada por un comentario mal detectado: el fallo de eliminación agresiva de comentarios se corrigió en 1.0.1; usar una versión reciente y revisar el resultado.

## Advertencias

- Minificar **no** valida la seguridad ni la procedencia del VBScript: solo transforma su sintaxis.
- El resultado en una sola línea es más difícil de leer y auditar; conservar siempre el original.
- Un minificador puede usarse para compactar cargas ofuscadas; emplearlo solo sobre scripts propios o autorizados y, si se analiza código sospechoso, en un entorno aislado.

## Referencias

- Repositorio: https://github.com/noraj/vbsmin
- Documentación: https://noraj.github.io/vbsmin/
- Uso: https://noraj.github.io/vbsmin/#/pages/usage
- Instalación: https://noraj.github.io/vbsmin/#/pages/install
- Changelog: https://github.com/noraj/vbsmin/blob/master/docs/CHANGELOG.md
- Gema: https://rubygems.org/gems/vbsmin

## Limitaciones

- Solo procesa VBScript; no ejecuta ni interpreta el código.
- El requisito de versión de Ruby difiere entre la gema publicada y master.
- No se instaló ni ejecutó la herramienta en el Atlas; los ejemplos proceden de la documentación y del código.
- La minificación puede alterar el comportamiento si el script depende de formato concreto; validar la salida con el intérprete de destino antes de usarla.
