# Bajo México

Bloque 3D interactivo de los sismos de magnitud 4.5 y más registrados entre 2000 y
2025 en México y Centroamérica (caja 14–33°N, 118–86°O), colocados a la
profundidad donde comenzaron. Inspirado en [Beneath Japan](https://buschbrian.github.io/projects/beneath-japan/).

Sitio: **https://zoroastromx2.github.io/sismos/** (GitHub Pages, carpeta `site/`).

## Qué incluye

- **Catálogo:** 3,015 sismos del USGS ComCat (M 4.5+, 2000–2025). Color continuo por
  profundidad (0–300 km), tamaño por magnitud; los ocultos bajo el relieve se ven
  tenues y se revelan al levantar la superficie o apagar «Tierra».
- **Relieve:** GMRT (tierra y batimetría), exagerado ×6, con línea de costa a nivel
  del mar.
- **Losa:** Slab2 región *Central America* (`cam`) con contornos cada 50 km y
  espesor real (`cam_slab2_thk`): cara superior, cara inferior, bordes y perfil
  en el corte con tramado diagonal; el espesor varía entre ~24 y 59 km.
- **Capas:** Tierra, Losa, Volcanes (46 holocenos del GVP Smithsonian, con conos
  de relieve y cráter; brillo rojo si su última erupción es de 2024 o después,
  pardo si es de 2000 o más reciente, y un halo que sigue las erupciones del GVP
  —18 episodios en 5 volcanes— en la fecha de la línea de tiempo), Placas (Bird,
  2003), Etiquetas, Mecanismos, Nombres de volcanes (rótulos opcionales con
  antisolapamiento, ordenados por altura) y línea de costa.
- **Controles:** profundidad ×1 / ×2 (transición suave en los primeros 100 km),
  rango de profundidad mínima/máxima (0–300 km), levantar superficie (0–120 km), corte vertical con lado conservado en azimut
  libre (0–175°) y posición ajustable, más un tirador arrastrable sobre el corte
  en la vista Mapa; rejilla de 100 km en profundidad / 200 km a lo largo y escala
  de profundidad (100–400 km) en el corte, vistas 3D, Mapa y Sección.
- **Mecanismos focales:** capa opcional con bolas de playa de esfera completa
  (evaluadas con el tensor de momento del USGS y la orientación de la cámara)
  para los 98 sismos de M 6+; la ficha muestra la esfera inferior impresa
  (`mechs.png`), tipo de falla (inversa, normal o transcurrente) y el filtro de
  magnitud mínima (M 4.5+ / 5+ / 6+ / 7+).
- **Sacudida (ShakeMap):** al seleccionar un sismo M 6+ con ShakeMap del USGS
  (74 de 98) se pinta la intensidad de Mercalli sobre tierra y contornos finos
  sobre el mar, con leyenda de colores e intensidad máxima en tierra en la
  ficha. Capa «Sacudida» activada por defecto en Capas. La grilla y los contornos
  se cargan bajo demanda la primera vez que se selecciona un sismo con ShakeMap.
- **Población expuesta (PAGER):** en la ficha de los 46 sismos M 6+ con producto
  `losspager` del USGS se muestra el nivel de alerta (verde, amarilla, naranja o
  roja), el MMI máximo y la población expuesta por banda de sacudida (III–IV,
  V–VI, VII, VIII, IX+), a partir de `json/exposures.json` o de `exposure.xml`
  en los eventos antiguos. En esos eventos antiguos la población es una
  estimación que agrupa ciudades por piso de MMI, y la ficha lo indica.
- **Rupturas finitas:** 9 modelos FFM del USGS (2003 Colima, 2012 Ometepec, 2014
  Coyuca, 2017 Tehuantepec, 2017 Puebla, 2018 Pinotepa, 2020 Oaxaca, 2021
  Acapulco y 2022 Michoacán), con selector de evento en el panel y acceso desde
  la ficha del sismo; la cámara encuadra el modelo elegido y la animación
  enciende cada parche al iniciar su deslizamiento (máximo y duración propios).
  Tehuantepec 2017 se carga al inicio (para el capítulo 10); los otros 8 modelos
  se cargan bajo demanda al elegirlos.
- **Historia:** 10 capítulos temáticos, un capítulo especial sobre el M 8.0 del
  19 de septiembre de 1985 (con su propia serie histórica, línea
  epicentro–Ciudad de México y línea de tiempo «sep 1985»), un capítulo sobre
  las coincidencias del 19 de septiembre (1985, 2017 y 2022 frente a los 12
  M 7+ del catálogo) y un capítulo final que reproduce los 26 años del
  catálogo mes a mes. Cada uno fija capas, corte, tiempo y vista. La línea de
  tiempo reproduce 2000–2025, 2025, septiembre de 2017, abril de 2010 o
  septiembre de 1985. Cada capítulo tiene enlace propio (`#cap-1` … `#cap-13`).
- **Descargar imagen:** botón en la cabecera que exporta la vista actual (mapa
  WebGL + etiquetas proyectadas + pie con capítulo y fuentes) como PNG.
- **Idioma (ES/EN):** selector `ES | EN` en la cabecera. El español es el idioma
  por defecto; el inglés traduce toda la interfaz, los 13 capítulos, la leyenda,
  las fichas y el pie del PNG, con fechas y números en `en-US`. La preferencia se
  guarda en `localStorage` (`sismos.lang`), se puede compartir con `?lang=en`
  (o `?lang=es`) y cambiar de idioma no pierde el estado ni recarga la página.
- **Ficha del sismo:** clic en un sismo muestra magnitud, profundidad, fecha UTC,
  hora local de Ciudad de México, posición relativa a la losa Slab2 (redondeada a
  5 km), mecanismo focal con bola de playa impresa (M 6+) y enlace a USGS; el
  sismo seleccionado se marca con un anillo y una línea vertical.
- **Volcanes interactivos:** lista «Buscar volcán» en el panel, tooltip al pasar
  el cursor (con aviso si está en erupción en la fecha de la línea de tiempo) y
  ficha al hacer clic (país, elevación, última erupción, tipo, episodios
  eruptivos del GVP y enlace al Smithsonian), con pin de selección en el mapa.
- **Clases de profundidad:** la leyenda permite ocultar o mostrar cada clase
  (0–70, 70–150, 150–300, 300+ km); su conteo sigue la línea de tiempo, la
  magnitud mínima y el modo histórico. Incluye aviso de profundidades redondeadas
  por el USGS (897 sismos a exactamente 10 km).
- **Mapa:** brújula que sigue la orientación de la cámara, barra de escala en las
  vistas cenitales (Mapa y mapa de 1985, con FOV de 4° casi ortográfico), botón
  «Reiniciar» en la cabecera y órbita completa (arrastrando se puede mirar el
  bloque desde abajo, con el relieve iluminado por una luz inferior).
- **Línea de tiempo:** histograma de dos tonos (parte transcurrida y total),
  contador descriptivo («N sismos de magnitud ≥ M»), barras naranjas clicables
  de episodios eruptivos del GVP (en el modo histórico no aparecen), marcas
  clicables de los sismos M 7+ del periodo mostrado y reproducción.
- **Resumen y gráficas:** total, magnitud máxima y profundidad promedio de la
  selección; histograma de profundidad (escala raíz o lineal, clic para activar
  o desactivar una clase), dispersión magnitud–profundidad y perfil de subducción
  frente a Slab2 (modos Perfil y Δ Losa), con vista ampliada en un modal.
- **Filtros y comparador:** región sísmica (Guerrero, Oaxaca, Chiapas, Valle
  Central, Michoacán–Col., Baja y Golfo, y Otros), tipo de falla para M 6+
  (inversa, normal, transcurrente) y comparador de dos sismos lado a lado, con
  botones «Fijar como A / B» en la ficha y «Ver en mapa» para saltar al evento.
- **Panel plegable:** en pantallas estrechas las secciones del panel se pliegan
  y «Resumen» queda abierto por defecto.
- **Buscar sismo:** búsqueda instantánea por lugar, fecha o ID del USGS dentro
  de los datos activos; los resultados se marcan como «fuera de filtro» cuando
  no cumplen los filtros y al elegirlos se ajustan el tiempo, la profundidad,
  la región, el corte y la vista para mostrar el sismo.
- **Resumen activo:** barra sobre el mapa con total, magnitud máxima y
  profundidad promedio de la selección, más una etiqueta con los filtros activos.
- **Compartir enlace:** copia una URL con el capítulo, idioma, filtros, capas,
  corte, vista y sismo seleccionado; al abrirla se reconstruye el estado.
- **PWA (instalar y sin conexión):** manifiesto e iconos para instalar en
  escritorio, Android e iOS; un service worker precarga la app y todos los datos
  sísmicos para abrir el mapa sin red y muestra un aviso cuando no hay conexión.
  Las peticiones usan red primero con respaldo en caché para no mezclar
  versiones antiguas y nuevas tras un despliegue.

## Estructura

```
site/                 sitio estático (lo que se publica)
  index.html
  styles.css
  js/data.js          carga de datos y proyección
  js/visibility.js    reglas de visibilidad de sismos (filtros y corte)
  js/i18n.js          diccionarios ES/EN, textos, locale y preferencia
  js/scene.js         Three.js: terreno, losa, sismos, corte, cámara
  js/story.js         capítulos de la historia (ES/EN)
  js/app.js           línea de tiempo, controles, ficha, leyenda, búsqueda, URL y PWA
  sw.js               service worker (red primero, respaldo en caché sin conexión)
  manifest.webmanifest manifiesto PWA
  data/               datos procesados (binarios + JSON)
  vendor/             three.module.min.js (r170)
  assets/             fuente Inter e iconos PWA
server.js             servidor estático local sin dependencias (npm run dev)
scripts/build_data.py pipeline de descarga y preproceso
scripts/test_*.mjs    pruebas Node (matemáticas, visibilidad, servidor y humo con Chrome headless)
scripts/test_build_data.py pruebas del pipeline (Python/QGIS)
package.json          scripts npm (dev/start/build/lint/test) y tipo de módulo
data/raw/             descargas originales y sources.json
SPEC.md               especificación y verificación de fuentes
```

## Correr localmente

```powershell
python -m http.server 8765 --directory site
# abrir http://localhost:8765/
```

También incluye un servidor local Node sin dependencias: `npm run dev` (escucha
en `http://127.0.0.1:3000`; usa `HOST`/`PORT` para cambiarlo). Cualquier servidor
estático sirve; no uses `file://` porque los módulos y `fetch` requieren HTTP.
En esta máquina el Python con GDAL/numpy es el de QGIS:
`E:\Program Files\QGIS 4.2.3\apps\Python312\python.exe`.

## Regenerar los datos

```powershell
python scripts/build_data.py            # usa data/raw si ya existe
python scripts/build_data.py --force    # vuelve a descargar todo
```

Requiere Python 3.10+, `numpy`, `requests`, GDAL (`osgeo`) y Pillow (`PIL`). El script descarga
USGS ComCat, Slab2 (`cam`), GMRT, GVP, PB2002 y Natural Earth, escribe
`site/data/*` y `data/raw/sources.json`, y comprueba la integridad de los datos
(conteos, formas de las rejillas, eventos destacados). La construcción se hace
en un directorio temporal y solo reemplaza `site/data/` si todo pasa; los crudos
truncados o ilegibles se rechazan y se vuelven a descargar. La fecha de consulta
(`retrieved`) se conserva mientras no haya descargas nuevas y `built` registra
cada compilación. Pruebas: `python scripts/test_build_data.py` (con el Python de
QGIS), `npm test` (matemáticas/regiones/visibilidad, servidor local y humo con
Chrome/Chromium headless si está instalado). El workflow de Pages ejecuta `node --check`
también sobre `server.js`, `site/sw.js` y `site/js/visibility.js`, las pruebas Node y
valida los JSON de
`site/data/` y `site/manifest.webmanifest`.

## Datos y método

| Fuente | Uso | Nota |
| --- | --- | --- |
| USGS ComCat FDSN | catálogo sísmico | consulta 2026-12-24 UTC; `eventtype=earthquake`; magnitudes mezclan tipos (mb, mww, mw…) |
| USGS detalles de evento | mecanismos focales y rupturas finitas | tensores de momento M 6+; 9 modelos `FFM.geojson` (3,184 parches en total; Tehuantepec 192 parches) |
| USGS PAGER | población expuesta | 46 sismos M 6+ con producto `losspager` (`json/exposures.json` o `exposure.xml`) |
| USGS ShakeMap | sacudida (MMI) | grilla MMI de baja resolución + contornos `cont_mmi.json` de 74 sismos M 6+ |
| USGS ComCat histórico | serie de 1985 | 33 sismos M 4.5+ del 19 sep al 31 dic 1985; mecanismo GCMT del M 8.0 |
| Slab2, Central America (`cam`) | losa de Cocos y espesor | grilla 0.05° de profundidad (`dep`) y espesor (`thk`, 24–59 km); Hayes et al. (2018). No hay modelo Slab2 propio para la placa Rivera |
| GMRT GridServer | relieve y batimetría | resolución `med`, remuestreada a 0.05°; Ryan et al. (2009) |
| GVP Smithsonian | volcanes holocenos y erupciones | 46 volcanes en la caja; capa WFS de erupciones holocenas (18 episodios que tocan 2000–2025 en 5 volcanes) |
| PB2002 (Bird, 2003) | fronteras de placas | vía `fraxen/tectonicplates` |
| Natural Earth | costa 1:50m | |

La caja incluye México, Guatemala, El Salvador y Honduras (por eso entra el M 7.3
de Guanaja, 2009). Proyección plana local con longitudes escaladas a 23.5°N; los
bordes se estiran hasta ~8 %. El catálogo y la losa son interpretaciones, no un
pronóstico sísmico.

## Despliegue en GitHub Pages

El flujo `.github/workflows/pages.yml` publica `site/` con GitHub Actions en cada
push a `main`. En el repositorio: **Settings → Pages → Build and deployment →
Source: GitHub Actions**. El workflow también se puede lanzar a mano
(`workflow_dispatch`).

## Atajos

- `←` / `→`: capítulo anterior / siguiente (cuando el foco no está en un control).
- `Esc`: cierra la ficha del sismo seleccionado.
- El botón «Descargar imagen» exporta la vista actual como PNG; cada capítulo
  tiene enlace propio `#cap-N`.

## Próximos pasos

- Más capítulos si los datos lo ameritan, o plantillas de póster.

## Créditos y licencia

Datos: U.S. Geological Survey, Slab2, GMRT, Smithsonian Global Volcanism Program,
Natural Earth. Código: Three.js (MIT), fuente Inter (OFL).

El código de este proyecto se comparte bajo licencia MIT (ver `LICENSE`). Los
datos y modelos conservan las licencias y condiciones de sus fuentes.

La ficha lista para el registro comunitario [México 3D](https://github.com/CoyStan/mexico-3d)
está en `pr/bajo-mexico-sismos.json`.
