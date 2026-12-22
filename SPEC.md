# Beneath México — spec de viabilidad

**Pregunta:** ¿se puede hacer para los sismos de México algo como
[Beneath Japan](https://buschbrian.github.io/projects/beneath-japan/)?

**Respuesta corta: sí.** Todas las fuentes de la página de referencia tienen
cobertura para México (catálogo USGS, Slab2, GMRT, volcanes GVP, placas PB2002,
tensores de momento y modelos de ruptura finita). Abajo van los datos ya
verificados, las diferencias con Japón, la arquitectura y el alcance mínimo.

## 1. Qué se replica

La página de referencia es un bloque 3D interactivo (Three.js, sitio estático,
datos binarios preprocesados) con sismos M4.5+ de 2000–2025 colocados a su
profundidad hipocentral. Funciones: color por profundidad, tamaño por magnitud,
relieve ×6 y profundidad real o ×2, plano de corte vertical (sección ↔ mapa),
capas conmutables (tierra, losa Slab2, placas, volcanes, mecanismos focales,
fronteras, etiquetas, deslizamiento de una ruptura), historia por capítulos,
línea de tiempo con reproducciones (2000–2025, 2025, un sismo) y ficha al
seleccionar un sismo.

La explicación de cómo se hizo (brief de un solo prompt para 6 pósters) es un
ejercicio aparte. Para México se puede hacer el bloque 3D y, si se quiere,
también el póster con el mismo brief adaptado (§8).

## 2. Datos verificados de la caja México–Centroamérica (consulta 2026-12-21/22 UTC)

**Alcance decidido:** se usa la caja completa, que incluye Guatemala, El Salvador
y Honduras (p. ej. el M7.3 de Guanaja 2009) además de México. Todas las
estadísticas se calculan sobre esa caja y el mapa debe rotular el alcance
("México y Centroamérica").

Consulta base (USGS FDSN, `eventtype=earthquake`, orden `time-asc`):

```
https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson
  &starttime=2000-01-01T00:00:00&endtime=2026-01-01T00:00:00
  &minmagnitude=4.5&minlatitude=14&maxlatitude=33
  &minlongitude=-118&maxlongitude=-86
  &eventtype=earthquake&orderby=time-asc
```

| Métrica | Valor |
| --- | --- |
| Sismos M4.5+ en la caja (2000–2025) | **3,015** (Japón: 12,311) |
| 2025 | 99 |
| Año pico: 2017 | 282 (Tehuantepec M8.2 y Puebla M7.1) |
| Profundidad < 70 km | **2,445 (81.1 %)** — 0–20: 1,403; 20–40: 619; 40–70: 423 |
| Profundidad 70–300 km | **570 (18.9 %)** — 70–100: 214; 100–150: 181; 150–300: 175 |
| Profundidad ≥ 300 km | **0** |
| M ≥ 6 | 98 (los 98 tienen tensor de momento) |
| M ≥ 7 | 12 |
| Sismo mayor | M 8.2 Tehuantepec, 2017-09-08, 47.4 km, `us2000ahv0` |
| Más profundo en la caja | 283.7 km (Guatemala, 2004-08-21) |
| Más profundo con "Mexico" en el lugar | 261 km (Chiapas, 2025-05-05, M5.8) |
| Sismos intermedios (70–300 km) por país | México 374, Guatemala 193, borde 3 |
| Intermedios por latitud | 14–18°N: 548; 18–19°N: 20; ≥19°N: 2 |
| M ≥ 6.5 con modelo de ruptura finita | 9 |

M7+ de la caja: 2003 Colima M7.6, 2009 Guanaja (Honduras) M7.3, 2010 Sierra El
Mayor M7.2, 2012 Ometepec M7.4, 2012 San Luis (Golfo de California) M7.0, 2014
Coyuca M7.2, 2017 Tehuantepec M8.2, 2017 Puebla M7.1, 2018 Pinotepa M7.2, 2020
Oaxaca M7.4, 2021 Acapulco M7.0, 2022 Michoacán M7.6.

Ruptura finita disponible en USGS para: 2003 Colima, 2012 Ometepec, 2014 Coyuca,
2017 Tehuantepec (M8.2), 2017 Puebla (M7.1), 2018 Pinotepa, 2020 Oaxaca, 2021
Acapulco, 2022 Michoacán. (Tehuantepec y Puebla son intraplaca, no megatrónica:
si se anima una ruptura, explicarlo.)

## 3. Capas: fuente y cobertura para México–Centroamérica

| Capa (Japón) | Fuente | Cobertura | Notas |
| --- | --- | --- | --- |
| Catálogo de sismos | USGS ComCat FDSN | Sí, 3,015 | Alternativa más densa: catálogo SSN-UNAM (M≥~3, otra escala de magnitud, DOI 10.21766/SSNMX/EC/MX). No mezclar con USGS. |
| Relieve tierra+mar | GMRT GridServer (`gmrt.org/services/GridServer`, probado 200) | Sí | Topografía y batimetría de la fosa Mesoamericana; exageración ×6 como en Japón. |
| Losa subducida | Slab2, región **Central America** (`cam`), ScienceBase `5aa31127e4b0b1c392ea3e68` | Sí | Grilla 0.05°; cubre −113…−79°O, 3…27°N; prof. máx. ~394 km (bajo Centroamérica). Incluye la losa de Cocos bajo México. **No hay modelo Slab2 separado para la placa Rivera**; decirlo en la leyenda. |
| Volcanes | GVP, capa WFS `Smithsonian_VOTW_Holocene_Volcanoes` | Sí, **46** en la caja | 29 México, 13 Guatemala, 1 El Salvador, 1 Honduras, 2 binacionales; incluye Campos Volcánicos y dorsales; filtrar o declarar. |
| Fronteras de placas | Bird (2003) PB2002 vía `fraxen/tectonicplates` | Sí | Cocos, Rivera, Norteamérica, Pacífico, Caribe. |
| Mecanismos focales | USGS ComCat `moment-tensor` | Sí, 98/98 para M≥6 | Mismo criterio que Japón. |
| Ruptura finita | USGS `finite-fault` | Sí, 9 eventos M≥6.5 | Usar 2017 Puebla, 2017 Tehuantepec o 2022 Michoacán como evento destacado. |
| Costas y etiquetas | Natural Earth | Sí | |

## 4. Historia que revelan los datos (borrador para los capítulos)

- **Título:** "Bajo México" / "Beneath Mexico"; alcance rotulado "México y
  Centroamérica (14–33°N, 118–86°O)".
- 81 % de los sismos son someros (<70 km), como en Japón (87 %), pero
  **no hay ninguno de 300 km o más** en toda la caja: el más profundo está a
  283.7 km (Guatemala) y los 570 sismos intermedios (70–300 km) se concentran
  en 14–18°N (Chiapas y Guatemala: 548); al norte de 19°N casi desaparecen (2).
- Lo somero domina la costa del Pacífico (Colima–Michoacán–Guerrero–Oaxaca–
  Chiapas) y el Golfo de California (fallas transformantes); lo intermedio
  dibuja la losa inclinada hacia el noreste.
- 2017 concentra el 9.4 % del catálogo (282 sismos) por Tehuantepec y Puebla.
- En el corte vertical se ve mejor con un plano N–S (p. ej. ~−97°O) o una franja
  de 17–19°N; la fosa está al oeste y la losa se hunde hacia el este/noreste.
- Diferencia clave con Japón: fondo del bloque ~350–400 km (no 660 km); el
  perfil no necesita tanto rango de profundidad y se aprecia mejor la losa.

## 5. Arquitectura mínima

- **App:** HTML + CSS + JS estático, Three.js; sin backend. Mismos módulos que
  la referencia: `data.mjs`, `scene.mjs`, `story.mjs`, `index.html`, estilos.
- **Datos:** descarga → preproceso → binarios (`quakes.bin`, `slab.bin`,
  `terrain.bin`, `plates.bin`) + `scene.json` / `layers.json`. Guardar crudos
  con fecha de descarga y el script que los generó.
- **Preproceso:** Python 3.12 (el de QGIS: `E:\Program Files\QGIS 4.2.3\apps\Python312\python.exe`).
- **Entorno actual:** repo vacío (`E:\AAD\3D\Sismos`, sin commits); Node no está
  en PATH (Three.js se puede vendorizar como archivo local).
- **Estructura propuesta:**
  ```
  data/raw/            descargas originales + fuentes.txt
  scripts/build_data.py
  site/index.html
  site/js/{data,scene,story}.mjs
  site/data/*.bin, *.json
  README.md
  ```

## 6. Funciones a entregar (mínimo completo)

1. Bloque 3D: superficie ×6, profundidad real o ×2, levantar superficie, cortar
   (plano vertical, sección/mapa), rejilla 100/200 km.
2. Capas: Tierra, Placas, Volcanes, Mecanismos (M≥6), Fronteras, Etiquetas,
   Losa Slab2, y la ruptura finita del evento elegido.
3. Leyenda con clases de profundidad y tamaños; colores iguales en leyenda y
   mapa; unidades en km.
4. Línea de tiempo: 2000–2025, 2025 y el evento elegido (p. ej. sep. 2017).
5. Selección de sismo: ficha con magnitud, profundidad, fecha y enlace al
   evento USGS.
6. Texto de historia y notas de fuentes con fecha de consulta y advertencias
   (Slab2 es interpretación; Rivera sin modelo propio; magnitudes mezclan tipos).

## 7. Riesgos y decisiones abiertas

- **Caja fijada (decidido):** se incluye Guatemala, El Salvador y Honduras
  (el M7.3 de Guanaja 2009 cae dentro) y el sur del Golfo de California; no
  recortar el borde. Rotular el alcance y no describir el catálogo como
  "solo México".
- **Slab2 `cam`:** una sola losa para todo el bloque; bajo el Golfo de
  California y Baja California no hay losa (son fallas transformantes). La
  placa Rivera no está modelada aparte.
- **Densidad:** 3,015 puntos (24 % de Japón) → menos solapamiento; ajustar
  radio/tamaño sin exagerar la magnitud.
- **GMRT:** verificar tiempo y resolución de la descarga GeoTIFF del área antes
  de fijar el pipeline; GEBCO es la alternativa.
- **Fondo del bloque:** 350–400 km recomendado (con 660 km quedaría vacío).
- **Ruptura finita:** verificar que el producto tenga parches utilizables para
  el evento elegido; Tehuantepec y Puebla son intraplaca.

## 8. Si además se quiere el póster "one prompt"

Mismo brief de la nota, cambiando: título "Beneath Mexico"; caja 14–33°N,
−118…−86°O (México y Centroamérica: incluye Guatemala, El Salvador y
Honduras); año 2025 o periodo 2000–2025; franja del perfil (p. ej. 17–19°N,
profundidad hacia abajo, oeste→este) o corte N–S; fuentes USGS + Slab2 `cam` +
GMRT + GVP + Natural Earth; entregables 2160×2700, preview 540×675, SVG/PDF,
datos, script y README.

## Fuentes consultadas (2026-12-21/22 UTC)

- USGS ComCat FDSN: https://earthquake.usgs.gov/fdsnws/event/1/
- Slab2 Central America: https://www.sciencebase.gov/catalog/item/5aa31127e4b0b1c392ea3e68
- GMRT: https://www.gmrt.org/services/GridServer
- GVP Holocene volcanoes WFS: https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows
- Placas: https://github.com/fraxen/tectonicplates (Bird, 2003)
- SSN-UNAM (opcional): http://www.ssn.unam.mx/ — DOI 10.21766/SSNMX/EC/MX
- Referencia: https://buschbrian.github.io/projects/beneath-japan/ y
  https://buschbrian.github.io/notes/beneath-japan-one-prompt/
