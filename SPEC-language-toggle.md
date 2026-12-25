# Spec Delta: Opción de idioma inglés (ES/EN) — V1

Status: accepted (preguntas abiertas resueltas el 2026-12-25)
Base: `SPEC.md` (spec de viabilidad) y la app actual en `site/`.

## Objective

Añadir una opción visible para cambiar el idioma de la aplicación entre español
(por defecto) e inglés, sin recargar la página y sin perder el estado actual
(capítulo, sismo/volcán seleccionado, tiempo, capas, corte, vista o zoom).

El usuario objetivo es cualquier visitante del sitio publicado en GitHub Pages.
El éxito significa que todo el texto de la interfaz, la historia, los controles,
las fichas, los tooltips, la leyenda, los mensajes de estado, los atributos ARIA
y el pie del PNG exportado cambian de idioma de forma consistente.

### Assumptions

1. Español sigue siendo el idioma por defecto; no se detecta automáticamente el
   idioma del navegador (`navigator.language` queda fuera).
2. El selector vive en la cabecera (`ES | EN`) y la preferencia se guarda en
   `localStorage` (`sismos.lang`); al recargar se respeta la preferencia guardada.
   `?lang=en` (o `?lang=es`) en la URL tiene prioridad, se aplica al cargar y se
   mantiene sincronizado al cambiar de idioma, sin perder otros parámetros ni el
   hash `#cap-N`.
3. Se traducen los textos propios de la app: HTML estático, los 13 capítulos de
   `story.js`, textos dinámicos de `app.js`, controles/ayudas/etiquetas de
   `scene.js`, leyendas y notas, mensajes de carga/error, ARIA/títulos y el pie
   del PNG exportado (incluida la fecha de consulta y las fuentes), que usan el
   idioma activo.
4. No se traducen datos de fuentes externas: nombres de lugares y eventos del
   USGS (`places`), nombres propios de volcanes/cerros/ciudades y nombres de
   archivos/datos. Las etiquetas estáticas del mapa (`México`, `Guatemala`,
   `Honduras`, `Golfo de México`, `Océano Pacífico`, `Fosa Mesoamericana`,
   `Ciudad de México`, etc.) sí se traducen mediante un mapeo de presentación,
   sin modificar `site/data/layers.json` ni el pipeline de datos.
5. Fechas, horas, números y listas usan el locale activo (`es-MX` / `en-US`);
   la hora local de la ficha sigue siendo `America/Mexico_City`.
6. El cambio de idioma no modifica datos, no requiere reconstruir `site/data/`
   ni añade dependencias de runtime (nada de frameworks i18n).
7. «Bajo México» se conserva como marca sin traducir (cabecera, `<h1>`, título
   de la pestaña y pie del PNG); el resto del texto que la acompaña sí se traduce.

## Tech Stack

- Sitio estático: HTML + CSS + módulos ES (`site/js/*.js`), Three.js r170
  vendorizado, fuente Inter local.
- Pruebas: Node `node:test` (`scripts/test_math.mjs`,
  `scripts/test_app_smoke.mjs`) y Python/QGIS (`scripts/test_build_data.py`).
- Sin backend, sin autenticación, sin pagos y sin dependencias npm nuevas.

## Commands

```powershell
# Desarrollo local
python -m http.server 8765 --directory site

# Pruebas existentes
python scripts/test_build_data.py                  # Python de QGIS con GDAL
node --test scripts/test_math.mjs scripts/test_app_smoke.mjs

# Sintaxis JS
node --check site/js/data.js
node --check site/js/scene.js
node --check site/js/story.js
node --check site/js/app.js

# Datos (no necesario para este cambio)
python scripts/build_data.py
```

## Project Structure

```
site/index.html              HTML estático y controles
site/styles.css              Estilos, incluido el selector de idioma
site/js/i18n.js              (nuevo) diccionarios ES/EN, t(), locale y aplicación al DOM
site/js/app.js               Estado, capítulos, fichas, timeline y export
site/js/story.js             Texto ES/EN de los 13 capítulos + apply(c) compartido
site/js/scene.js             Textos/ARIA de etiquetas y controles de la escena
site/js/data.js              Formateadores de fecha/número según locale activo
scripts/test_math.mjs        Pruebas puras (datos y utilidades)
scripts/test_app_smoke.mjs   Prueba de humo headless (capítulos, idioma, reduced-motion)
scripts/test_build_data.py   Pruebas del pipeline (sin cambios de datos)
README.md                    Documentación en español; mencionar el selector
```

## Code Style

Diccionario plano por idioma, claves estables y parámetros explícitos; sin
concatenar frases a mano en los módulos:

```js
// site/js/i18n.js
export const STRINGS = {
  es: { "timeline.play": "▶ Reproducir", "card.rupture": "Ver ruptura finita ({n} parches · {s} s) →" },
  en: { "timeline.play": "▶ Play", "card.rupture": "View finite rupture ({n} patches · {s} s) →" },
};
export function t(key, vars = {}) { /* lookup en idioma activo + interpolación */ }
```

Capítulos con `apply` compartido y copia por idioma:

```js
// site/js/story.js
{
  apply(c) { /* igual para ambos idiomas */ },
  es: { kicker: "01 · El catálogo", title: "…", body: "…", facts: ["…"] },
  en: { kicker: "01 · The catalog", title: "…", body: "…", facts: ["…"] },
}
```

Convenciones:

- Los textos visibles nuevos van al diccionario o a `story.js`; nunca se dejan
  literales en español dentro de `app.js`/`scene.js`/`index.html`.
- El HTML estático usa atributos `data-i18n` (y `data-i18n-aria-label`,
  `data-i18n-title` o `data-i18n-content` cuando haga falta); `applyStatic()`
  actualiza `textContent`, atributos y `document.documentElement.lang`.
- Los formateadores (`fmtInt`, `fmtDate`, `fmtDateTime`, `fmtMonthYear`,
  `fmtLocal` y textos de timeline/export) se seleccionan desde el locale activo,
  no desde constantes fijas en español.
- Nada de `innerHTML` con texto traducido; se sigue usando `textContent`.

## Testing Strategy

- **Node puro (`scripts/test_math.mjs`):** paridad de claves ES/EN, ausencia de
  cadenas vacías, interpolación de parámetros y formateadores de fecha/número
  en ambos locales.
- **Smoke test headless (`scripts/test_app_smoke.mjs`):** cargar la app, cambiar
  a inglés, comprobar `document.documentElement.lang`, textos representativos
  (cabecera, capítulo, control de corte, leyenda, ficha, tooltip/ayuda), que el
  capítulo/estado seleccionado no se pierde, `?lang=en`, fechas del pie y PNG
  exportado, y que vuelve a español; conservar las comprobaciones actuales de
  capítulos y `prefers-reduced-motion`.
- **Datos (`scripts/test_build_data.py`):** sin cambios; no se tocan archivos
  generados.
- **Manual:** revisar 1154×803 y móvil estrecho (el texto inglés suele ser más
  largo; no debe recortarse la tarjeta ni desbordar el panel), y exportar PNG en
  ambos idiomas.
- El workflow de Pages ya ejecuta `node --check`, las pruebas Node y la
  validación JSON; se amplía con la nueva prueba Node sin añadir dependencias.

## Boundaries

- **Always:** mantener español como default y compatibilidad con los enlaces
  `#cap-N`; actualizar `document.documentElement.lang`; actualizar tests y
  `README.md`; ejecutar `node --check` y las pruebas Node antes de commitear;
  mantener el render bajo demanda y la carga diferida ya existentes.
- **Ask first:** añadir una dependencia o framework de i18n, modificar el
  pipeline de datos o `site/data/`, cambiar el workflow de despliegue más allá
  de añadir la prueba, o traducir también README/SPEC/fuentes externas.
- **Never:** romper el idioma español por defecto, modificar nombres de lugares
  del USGS o datos crudos, usar `innerHTML` con traducciones, o dejar textos
  visibles mezclados entre idiomas.

## Success Criteria

1. Hay un control visible y accesible en la cabecera para cambiar entre `ES` y
   `EN` (con `aria-label`/`aria-pressed` y foco de teclado visible).
2. Al pulsar `EN`, todos los textos de la interfaz, los 13 capítulos, leyendas,
   notas, tooltips, fichas, ayuda, estados de carga/error, atributos ARIA y el
   pie del PNG exportado quedan en inglés; `document.documentElement.lang === "en"`;
   la marca «Bajo México» se conserva sin traducir.
3. Al volver a `ES` todo queda como antes; el idioma por defecto sin preferencia
   guardada es español.
4. Cambiar de idioma no recarga la página ni pierde capítulo, sismo/volcán
   seleccionado, tiempo, capas, corte, vista o zoom.
5. La preferencia persiste tras recargar (`localStorage`), `?lang=en` abre la app
   en inglés y no se rompen los enlaces `#cap-N`.
6. Fechas/números cambian de formato (`es-MX` ↔ `en-US`) y la hora local sigue
   mostrando `America/Mexico_City`.
7. No hay claves faltantes ni cadenas visibles en el otro idioma (salvo datos
   propios del USGS/GVP); los capítulos ES/EN tienen los mismos campos no vacíos.
8. `node --check` de los cinco módulos, `node --test scripts/test_math.mjs
   scripts/test_app_smoke.mjs` y `python scripts/test_build_data.py` pasan; la
   tarjeta y el panel no se recortan en 1154×803 ni en móvil.
9. No se añaden dependencias de runtime ni se modifican datos generados.

## Out of Scope (Deferred)

- Detección automática por `navigator.language` o geolocalización: mantiene el
  default predecible en español.
- URLs bilingües por capítulo (`/en/...`): `?lang=en` + `#cap-N` ya cubre el
  enlace directo en inglés.
- Más idiomas (solo ES/EN en V1): evita mantener diccionarios sin traductor.
- Traducir README.md, SPEC.md, comentarios internos o nombres de fuentes:
  documentación de desarrollo en español.
- Traducir nombres propios/datos de USGS, GVP o volcanes: son datos de fuente.
- Cambiar el pipeline de datos para generar etiquetas bilingües: se resuelve en
  presentación para no regenerar `site/data/`.

## Resolved Decisions

1. `?lang=en` sí entra en V1 (y `?lang=es`); tiene prioridad sobre la preferencia
   guardada y se sincroniza con la URL.
2. El idioma se recuerda en `localStorage` (`sismos.lang`).
3. El PNG exportado usa el idioma activo para fecha, capítulo, título y fuentes.
4. «Bajo México» se conserva como marca propia sin traducir; la marca de la
   cabecera pasa a ser «Bajo México».
