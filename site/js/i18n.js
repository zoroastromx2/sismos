// Textos de la interfaz en español (por defecto) e inglés. Sin dependencias.
const STORAGE_KEY = "sismos.lang";
let lang = "es";

export const STRINGS = {
  es: {
    "meta.title": "Bajo México · Sismos y profundidad",
    "meta.description": "Sismos de magnitud 4.5 y más, 2000–2025, en México y Centroamérica, a la profundidad donde comenzaron. Bloque 3D interactivo con datos del USGS, Slab2 y GMRT.",
    "nav.label": "Enlaces",
    "lang.label": "Idioma",
    "nav.reset": "Reiniciar",
    "nav.resetTitle": "Volver al inicio",
    "nav.sources": "Fuentes y método",
    "nav.export": "Descargar imagen",
    "nav.exportTitle": "Descargar la vista actual como PNG",
    "nav.github": "GitHub",
    "story.label": "Historia",
    "story.overline": "Sismos de México · 2000–2025",
    "story.lede": "Sismos de magnitud 4.5 y más, 2000–2025, a la profundidad donde comenzaron.",
    "story.prevTitle": "Capítulo anterior",
    "story.nextTitle": "Capítulo siguiente",
    "story.pipsLabel": "Capítulos",
    "notes.summary": "Cómo leer el mapa",
    "notes.p1": "Cada esfera marca dónde comenzó un sismo: su epicentro a la profundidad hipocentral. El color indica la profundidad bajo el nivel del mar y el tamaño, la magnitud reportada por el catálogo (que mezcla tipos de magnitud). Los puntos tenues son sismos ocultos bajo el relieve; «Levantar superficie» o desactivar «Tierra» los deja a la vista.",
    "notes.p2": "El corte es un plano vertical: el deslizador elige el lado que se conserva (azimut 0–175°), quita el lado opuesto del bloque y muestra los sismos de los 150 km posteriores al plano en color pleno; los más lejanos se atenúan. «Sección» mira de frente al corte y «Mapa» mira desde arriba con el norte hacia arriba y perspectiva casi ortográfica; en la vista Mapa puedes arrastrar el tirador del corte para desplazarlo. La rejilla del corte va cada 100 km de profundidad y 200 km a lo largo. En la leyenda, haz clic en una clase de profundidad para ocultarla o mostrarla; su conteo sigue la línea de tiempo y el filtro de magnitud.",
    "notes.p3": "La superficie es relieve GMRT exagerado seis veces; la profundidad es real o el doble con «Profundidad ×2», con una transición suave en los primeros 100 km. La losa es el modelo Slab2 (región Central America) con espesor (cara inferior y borde tramados) y contornos cada 50 km; no incluye un modelo propio para la placa Rivera. Los conos son volcanes activos en el Holoceno según el Smithsonian y no están a escala; su brillo marca erupciones en la fecha de la línea de tiempo (GVP) y las barras naranjas de la línea de tiempo indican episodios eruptivos. Las bolas de playa del mapa son esferas completas de los tensores del USGS (la ficha muestra la esfera inferior impresa); la ficha de un sismo M 6+ con ShakeMap incluye además la población expuesta por nivel de sacudida de PAGER.",
    "stage.label": "Mapa 3D de sismos",
    "canvas.aria": "Bloque 3D de sismos de México y Centroamérica. Arrastra para girar, usa la rueda para acercar y haz clic en un sismo para ver su ficha.",
    "hint": "Arrastra para girar · Mayús + arrastra para mover · Rueda para acercar · Clic o pasa el cursor sobre un sismo",
    "card.kicker": "Sismo seleccionado",
    "card.close": "Cerrar ficha",
    "card.mag": "Magnitud",
    "card.depth": "Profundidad",
    "card.date": "Fecha (UTC)",
    "card.usgs": "Ver ficha en USGS →",
    "card.beachAria": "Mecanismo focal, esfera inferior",
    "vcard.kicker": "Volcán seleccionado",
    "vcard.country": "País",
    "vcard.elev": "Elevación",
    "vcard.last": "Última erupción",
    "vcard.gvp": "Ver ficha en GVP →",
    "loading": "Cargando los sismos…",
    "panel.label": "Capas y controles",
    "panel.layers": "Capas",
    "layer.terrain": "Tierra",
    "layer.slab": "Losa (Slab2)",
    "layer.volcanoes": "Volcanes",
    "layer.plates": "Placas",
    "layer.labels": "Etiquetas",
    "layer.mechanisms": "Mecanismos",
    "layer.mechanismsTitle": "Mecanismos focales del USGS para M 6 o más",
    "layer.shaking": "Sacudida",
    "layer.shakingTitle": "Colorea la sacudida del USGS (ShakeMap) al seleccionar un sismo",
    "layer.volcanoLabels": "Nombres de volcanes",
    "layer.volcanoLabelsTitle": "Mostrar los nombres de los volcanes visibles",
    "volcano.search": "Buscar volcán",
    "volcano.selectAria": "Buscar un volcán",
    "volcano.choose": "Elige un volcán…",
    "volcano.recent": "Reciente",
    "volcano.since2000": "Desde 2000",
    "volcano.others": "Otros",
    "volcano.note": "El brillo del cono indica erupción en la fecha de la línea de tiempo; las barras naranjas de la línea de tiempo marcan episodios eruptivos del GVP.",
    "depth.heading": "Profundidad",
    "depth.scaleAria": "Escala de profundidad",
    "mag.heading": "Mostrar magnitud",
    "mag.aria": "Magnitud mínima",
    "lift.label": "Levantar superficie",
    "cut.heading": "Corte",
    "cut.on": "Cortar el bloque",
    "cut.side": "Lado que conserva",
    "cut.sideAria": "Lado del bloque que conserva el corte",
    "cut.sideTitle": "Lado del bloque que se conserva; el corte es perpendicular",
    "cut.position": "Posición",
    "cut.posAria": "Posición del corte",
    "cut.viewsAria": "Vista",
    "view.3d": "3D",
    "view.map": "Mapa",
    "view.section": "Sección",
    "shake.heading": "Sacudida · ShakeMap (Mercalli)",
    "shake.noteBefore": "Color sobre tierra y líneas finas sobre el mar. Intensidad máxima en tierra:",
    "shake.noteAfter": "(USGS ShakeMap).",
    "rupture.heading": "Ruptura finita · USGS",
    "rupture.layer": "Mostrar modelo de ruptura",
    "rupture.selectAria": "Modelo de ruptura finita",
    "legend.heading": "Leyenda",
    "legend.color": "Color = profundidad bajo el nivel del mar (km)",
    "legend.classNote": "Clic en una clase para ocultarla o mostrarla; el conteo sigue la línea de tiempo y la magnitud.",
    "legend.size": "Tamaño = magnitud (no es intensidad)",
    "legend.colorNote": "El color cambia de forma continua: cada muestra es el color del centro de su rango. El catálogo mezcla tipos de magnitud (mb, Mww, Mw…).",
    "legend.mech": "Mecanismos (capa): bolas de playa del USGS para M 6+, esfera completa en el mapa (gira con la cámara); la ficha muestra la esfera inferior impresa. Naranja = cuadrantes comprimidos (empuje inicial hacia afuera); claro = dilatados.",
    "legend.rupture": "Ruptura finita (capa): cada parche se ilumina al iniciar su deslizamiento; amarillo → rojo según el deslizamiento del modelo elegido (máximo en el panel).",
    "timeline.label": "Línea de tiempo",
    "spans.aria": "Periodo",
    "span.all": "2000–2025",
    "span.2025": "2025",
    "span.sep2017": "sep 2017",
    "span.abr2010": "abr 2010",
    "span.sep1985": "sep 1985",
    "time.aria": "Momento de la línea de tiempo",
    "footer.sourcesLabel": "Fuentes:",
    "footer.sourcesBefore": "USGS ComCat, consultado el",
    "footer.sourcesAfter": "(incluye catálogo histórico 1985, mecanismo GCMT, modelos de ruptura finita y PAGER) · Slab2, región Central America (Hayes et al., 2018) · GMRT (Ryan et al., 2009) · Volcanes y erupciones: Global Volcanism Program, Smithsonian · Fronteras de placas: Bird (2003), PB2002 · Costa: Natural Earth.",
    "footer.note": "Proyección plana local con longitudes escaladas a 23.5°N (los bordes se estiran hasta ~8 %). Hecho con Three.js. El catálogo y el modelo de losa son interpretaciones: no es un pronóstico sísmico.",
    "footer.retrievedFallback": "24 dic 2026",
    "timeline.until": "hasta {date}",
    "timeline.sep1985End": "19 sep – 18 oct 1985",
    "play.play": "▶ Reproducir",
    "play.pause": "❚❚ Pausa",
    "count.one": "{n} sismo de magnitud ≥ M {m}",
    "count.many": "{n} sismos de magnitud ≥ M {m}",
    "rupture.idle": "{n} parches · {s} s · máx {v} m",
    "rupture.label": "{year} · M {mag} · {place} ({n} parches)",
    "rupture.complete": "Ruptura completa · {s} s",
    "rupture.t0": "t = 0 s · dura {s} s",
    "rupture.t": "t = {t} s · dura {s} s",
    "rupture.layerOn": "Modelo completo · {s} s",
    "rupture.animate": "▶ Animar",
    "rupture.replay": "↻ Repetir",
    "card.rupture": "Ver ruptura finita ({n} parches · {s} s) →",
    "tip.quake": "Sismo",
    "tip.click": "Clic para ver la ficha",
    "volcano.lastPrefix": "Última erupción: ",
    "volcano.noDate": "Sin fecha",
    "volcano.bc": "≈ {y} a. C.",
    "volcano.active": "En erupción en la fecha de la línea de tiempo",
    "volcano.ongoing": "en curso",
    "volcano.type": "Tipo: {type}",
    "volcano.eruptions": "Erupciones GVP: {list}",
    "volcano.groupRecent": "Con erupción desde 2000",
    "volcano.groupOthers": "Otros",
    "eruption.title": "{volcano} · erupción {text} (GVP)",
    "eruption.vei": " (VEI {vei})",
    "pager.head": "Población expuesta · PAGER",
    "pager.alert.green": "Alerta verde",
    "pager.alert.yellow": "Alerta amarilla",
    "pager.alert.orange": "Alerta naranja",
    "pager.alert.red": "Alerta roja",
    "pager.maxMmi": "· MMI máx. {v}",
    "pager.rowTitle": "{band}: {n} personas expuestas (USGS PAGER)",
    "pager.note": "Evento antiguo: estimación agrupando ciudades por piso de MMI.",
    "card.mechPrefix": "Mecanismo: falla ",
    "mech.inversa": "inversa (compresión)",
    "mech.normal": "normal (extensión)",
    "mech.transcurrente": "transcurrente (rumbo)",
    "card.mechSuffixHist": " · GCMT-USGS",
    "card.mechSuffixTensor": " · tensor USGS",
    "card.slabLevel": "≈ al nivel de la losa (Slab2)",
    "card.slabBelow": "≈ {n} km por debajo de la losa (Slab2)",
    "card.slabAbove": "≈ {n} km por encima de la losa (Slab2)",
    "card.shake": "Sacudida máxima en tierra: MMI {v} · USGS ShakeMap",
    "card.noShake": "Sin ShakeMap del USGS para este sismo",
    "card.local": "Hora local (CDMX): {d}",
    "cut.off": "Corte desactivado",
    "cut.keeps": "Conserva {dir} · {lat}°N, {lon}°O",
    "cut.outside": "Corte fuera del bloque",
    "lift.out": "En su sitio",
    "depth.0": "0–70 km",
    "depth.1": "70–150 km",
    "depth.2": "150–300 km",
    "depth.3": "300 km o más",
    "legend.toggleTitle": "Mostrar u ocultar sismos de {name}",
    "depth.note": "Aviso: el USGS redondea muchas profundidades. {n10} sismos ({pct} %) figuran exactamente a 10 km{m6}; {n33} a 33 km y {n35} a 35 km.",
    "depth.noteM6": " ({n} de ellos M 6+)",
    "chapter.title": "Capítulo {n}: {title}",
    "export.data": "Datos: USGS ComCat, consultado el {date} · Slab2 (Hayes et al., 2018) · GMRT · GVP Smithsonian · PB2002 (Bird, 2003) · Natural Earth",
    "load.error": "No se pudo cargar el mapa: {msg}",
    "data.loadError": "No se pudo cargar data/{name} ({status})",
    "data.ruptureError": "No se pudo cargar la ruptura {id} ({status})",
    "scene.histLabel": "≈ {km} km a Ciudad de México",
    "scene.sep19Label": "19 sep {year} · M {mag}",
    "scene.cutGripTitle": "Arrastra para mover el corte",
  },
  en: {
    "meta.title": "Bajo México · Earthquakes and depth",
    "meta.description": "Earthquakes of magnitude 4.5 and above, 2000–2025, in Mexico and Central America, at the depth where they began. Interactive 3D block with USGS, Slab2 and GMRT data.",
    "nav.label": "Links",
    "lang.label": "Language",
    "nav.reset": "Reset",
    "nav.resetTitle": "Back to start",
    "nav.sources": "Sources & method",
    "nav.export": "Download image",
    "nav.exportTitle": "Download the current view as PNG",
    "nav.github": "GitHub",
    "story.label": "Story",
    "story.overline": "Mexico earthquakes · 2000–2025",
    "story.lede": "Earthquakes of magnitude 4.5 and above, 2000–2025, at the depth where they began.",
    "story.prevTitle": "Previous chapter",
    "story.nextTitle": "Next chapter",
    "story.pipsLabel": "Chapters",
    "notes.summary": "How to read the map",
    "notes.p1": "Each sphere marks where an earthquake began: its epicenter at hypocenter depth. The color shows depth below sea level and the size shows the magnitude reported by the catalog (which mixes magnitude types). Faint dots are earthquakes hidden beneath the relief; “Lift surface” or turning off “Land” reveals them.",
    "notes.p2": "The cut is a vertical plane: the slider chooses the side that is kept (azimuth 0–175°), removes the opposite side of the block and shows earthquakes within 150 km behind the plane in full color; farther ones are dimmed. “Section” looks straight at the cut and “Map” looks from above with north up and a nearly orthographic perspective; in Map view you can drag the cut handle to move it. The cut grid is drawn every 100 km in depth and 200 km along. In the legend, click a depth class to hide or show it; its count follows the timeline and magnitude filter.",
    "notes.p3": "The surface is GMRT relief exaggerated six times; depth is real or doubled with “Depth ×2”, with a smooth transition in the first 100 km. The slab is the Slab2 model (Central America region) with thickness (hatched lower face and edge) and contours every 50 km; it does not include a separate model for the Rivera plate. Cones are volcanoes active in the Holocene according to the Smithsonian and are not to scale; their glow marks eruptions at the timeline date (GVP) and orange bars on the timeline show eruptive episodes. Beach balls on the map are full spheres from USGS moment tensors (the card shows the printed lower hemisphere); the card of an M 6+ earthquake with a ShakeMap also includes PAGER exposed population by shaking level.",
    "stage.label": "3D earthquake map",
    "canvas.aria": "3D block of earthquakes in Mexico and Central America. Drag to orbit, use the wheel to zoom and click an earthquake to view its details.",
    "hint": "Drag to orbit · Shift + drag to pan · Wheel to zoom · Click or hover over an earthquake",
    "card.kicker": "Selected earthquake",
    "card.close": "Close details",
    "card.mag": "Magnitude",
    "card.depth": "Depth",
    "card.date": "Date (UTC)",
    "card.usgs": "View on USGS →",
    "card.beachAria": "Focal mechanism, lower hemisphere",
    "vcard.kicker": "Selected volcano",
    "vcard.country": "Country",
    "vcard.elev": "Elevation",
    "vcard.last": "Last eruption",
    "vcard.gvp": "View on GVP →",
    "loading": "Loading earthquakes…",
    "panel.label": "Layers and controls",
    "panel.layers": "Layers",
    "layer.terrain": "Land",
    "layer.slab": "Slab (Slab2)",
    "layer.volcanoes": "Volcanoes",
    "layer.plates": "Plates",
    "layer.labels": "Labels",
    "layer.mechanisms": "Mechanisms",
    "layer.mechanismsTitle": "USGS focal mechanisms for M 6 or more",
    "layer.shaking": "Shaking",
    "layer.shakingTitle": "Color the USGS ShakeMap when selecting an earthquake",
    "layer.volcanoLabels": "Volcano names",
    "layer.volcanoLabelsTitle": "Show the names of visible volcanoes",
    "volcano.search": "Search volcano",
    "volcano.selectAria": "Search for a volcano",
    "volcano.choose": "Choose a volcano…",
    "volcano.recent": "Recent",
    "volcano.since2000": "Since 2000",
    "volcano.others": "Others",
    "volcano.note": "The cone glow marks eruptions at the timeline date; orange bars on the timeline mark GVP eruptive episodes.",
    "depth.heading": "Depth",
    "depth.scaleAria": "Depth scale",
    "mag.heading": "Show magnitude",
    "mag.aria": "Minimum magnitude",
    "lift.label": "Lift surface",
    "cut.heading": "Cut",
    "cut.on": "Cut the block",
    "cut.side": "Side kept",
    "cut.sideAria": "Side of the block kept by the cut",
    "cut.sideTitle": "Side of the block that is kept; the cut is perpendicular",
    "cut.position": "Position",
    "cut.posAria": "Cut position",
    "cut.viewsAria": "View",
    "view.3d": "3D",
    "view.map": "Map",
    "view.section": "Section",
    "shake.heading": "Shaking · ShakeMap (Mercalli)",
    "shake.noteBefore": "Color over land and thin lines over sea. Maximum intensity on land:",
    "shake.noteAfter": "(USGS ShakeMap).",
    "rupture.heading": "Finite rupture · USGS",
    "rupture.layer": "Show rupture model",
    "rupture.selectAria": "Finite-fault model",
    "legend.heading": "Legend",
    "legend.color": "Color = depth below sea level (km)",
    "legend.classNote": "Click a class to hide or show it; the count follows the timeline and magnitude filter.",
    "legend.size": "Size = magnitude (not intensity)",
    "legend.colorNote": "Color changes continuously: each sample is the color at the center of its range. The catalog mixes magnitude types (mb, Mww, Mw…).",
    "legend.mech": "Mechanisms (layer): USGS beach balls for M 6+, full sphere on the map (rotates with the camera); the card shows the printed lower hemisphere. Orange = compressed quadrants (initial push outward); light = dilatational.",
    "legend.rupture": "Finite rupture (layer): each patch lights up when its slip starts; yellow → red by slip of the selected model (maximum shown in the panel).",
    "timeline.label": "Timeline",
    "spans.aria": "Period",
    "span.all": "2000–2025",
    "span.2025": "2025",
    "span.sep2017": "Sep 2017",
    "span.abr2010": "Apr 2010",
    "span.sep1985": "Sep 1985",
    "time.aria": "Timeline date",
    "footer.sourcesLabel": "Sources:",
    "footer.sourcesBefore": "USGS ComCat, retrieved on",
    "footer.sourcesAfter": "(includes 1985 historical catalog, GCMT mechanism, finite-fault models and PAGER) · Slab2, Central America region (Hayes et al., 2018) · GMRT (Ryan et al., 2009) · Volcanoes and eruptions: Global Volcanism Program, Smithsonian · Plate boundaries: Bird (2003), PB2002 · Coast: Natural Earth.",
    "footer.note": "Local planar projection with longitudes scaled at 23.5°N (edges stretch up to ~8%). Made with Three.js. The catalog and slab model are interpretations: not an earthquake forecast.",
    "footer.retrievedFallback": "Dec 24, 2026",
    "timeline.until": "until {date}",
    "timeline.sep1985End": "Sep 19 – Oct 18, 1985",
    "play.play": "▶ Play",
    "play.pause": "❚❚ Pause",
    "count.one": "{n} earthquake of magnitude ≥ M {m}",
    "count.many": "{n} earthquakes of magnitude ≥ M {m}",
    "rupture.idle": "{n} patches · {s} s · max {v} m",
    "rupture.label": "{year} · M {mag} · {place} ({n} patches)",
    "rupture.complete": "Rupture complete · {s} s",
    "rupture.t0": "t = 0 s · lasts {s} s",
    "rupture.t": "t = {t} s · lasts {s} s",
    "rupture.layerOn": "Full model · {s} s",
    "rupture.animate": "▶ Animate",
    "rupture.replay": "↻ Replay",
    "card.rupture": "View finite rupture ({n} patches · {s} s) →",
    "tip.quake": "Earthquake",
    "tip.click": "Click to view details",
    "volcano.lastPrefix": "Last eruption: ",
    "volcano.noDate": "No date",
    "volcano.bc": "≈ {y} BC",
    "volcano.active": "Erupting at the timeline date",
    "volcano.ongoing": "ongoing",
    "volcano.type": "Type: {type}",
    "volcano.eruptions": "GVP eruptions: {list}",
    "volcano.groupRecent": "Erupted since 2000",
    "volcano.groupOthers": "Others",
    "eruption.title": "{volcano} · eruption {text} (GVP)",
    "eruption.vei": " (VEI {vei})",
    "pager.head": "Exposed population · PAGER",
    "pager.alert.green": "Green alert",
    "pager.alert.yellow": "Yellow alert",
    "pager.alert.orange": "Orange alert",
    "pager.alert.red": "Red alert",
    "pager.maxMmi": "· max MMI {v}",
    "pager.rowTitle": "{band}: {n} people exposed (USGS PAGER)",
    "pager.note": "Older event: estimate by grouping cities by MMI floor.",
    "card.mechPrefix": "Mechanism: ",
    "mech.inversa": "reverse fault (compression)",
    "mech.normal": "normal fault (extension)",
    "mech.transcurrente": "strike-slip fault",
    "card.mechSuffixHist": " · GCMT-USGS",
    "card.mechSuffixTensor": " · USGS tensor",
    "card.slabLevel": "≈ at slab level (Slab2)",
    "card.slabBelow": "≈ {n} km below the slab (Slab2)",
    "card.slabAbove": "≈ {n} km above the slab (Slab2)",
    "card.shake": "Maximum shaking on land: MMI {v} · USGS ShakeMap",
    "card.noShake": "No USGS ShakeMap for this earthquake",
    "card.local": "Local time (Mexico City): {d}",
    "cut.off": "Cut off",
    "cut.keeps": "Keeps {dir} · {lat}°N, {lon}°W",
    "cut.outside": "Cut outside block",
    "lift.out": "In place",
    "depth.0": "0–70 km",
    "depth.1": "70–150 km",
    "depth.2": "150–300 km",
    "depth.3": "300 km or more",
    "legend.toggleTitle": "Show or hide earthquakes of {name}",
    "depth.note": "Note: the USGS rounds many depths. {n10} earthquakes ({pct}%) are listed at exactly 10 km{m6}; {n33} at 33 km and {n35} at 35 km.",
    "depth.noteM6": " ({n} of them M 6+)",
    "chapter.title": "Chapter {n}: {title}",
    "export.data": "Data: USGS ComCat, retrieved on {date} · Slab2 (Hayes et al., 2018) · GMRT · GVP Smithsonian · PB2002 (Bird, 2003) · Natural Earth",
    "load.error": "Could not load the map: {msg}",
    "data.loadError": "Could not load data/{name} ({status})",
    "data.ruptureError": "Could not load rupture {id} ({status})",
    "scene.histLabel": "≈ {km} km to Mexico City",
    "scene.sep19Label": "Sep 19, {year} · M {mag}",
    "scene.cutGripTitle": "Drag to move the cut",
  },
};

export const COMPASS_NAMES = {
  es: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"],
  en: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"],
};

const MAP_LABELS_EN = {
  "México": "Mexico",
  "Guatemala": "Guatemala",
  "Honduras": "Honduras",
  "Ciudad de México": "Mexico City",
  "Guadalajara": "Guadalajara",
  "Monterrey": "Monterrey",
  "Oaxaca": "Oaxaca",
  "Golfo de México": "Gulf of Mexico",
  "Océano Pacífico": "Pacific Ocean",
  "Fosa Mesoamericana": "Middle America Trench",
};

const MONTH_FMT = {
  es: new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }),
};

export function getLang() {
  return lang;
}

export function getLocale() {
  return lang === "en" ? "en-US" : "es-MX";
}

export function t(key, vars = {}) {
  const dict = STRINGS[lang] || STRINGS.es;
  let text = dict[key] ?? STRINGS.es[key] ?? key;
  for (const [k, v] of Object.entries(vars)) text = text.split("{" + k + "}").join(String(v));
  return text;
}

export function translateMapLabel(text) {
  return lang === "en" ? (MAP_LABELS_EN[text] || text) : text;
}

export function monthShort(monthIndex) {
  return MONTH_FMT[lang].format(new Date(Date.UTC(2000, monthIndex, 1))).replace(".", "");
}

export function syncLanguageURL() {
  if (typeof location === "undefined" || typeof history === "undefined") return;
  const url = new URL(location.href);
  if (lang === "en") url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  const qs = url.searchParams.toString();
  history.replaceState(null, "", url.pathname + (qs ? "?" + qs : "") + url.hash);
}

export function setLang(next, { persist = true, updateURL = true } = {}) {
  lang = next === "en" ? "en" : "es";
  if (persist && typeof localStorage !== "undefined") {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* almacenamiento no disponible */ }
  }
  if (updateURL) syncLanguageURL();
  return lang;
}

export function initLanguage() {
  let picked = null;
  if (typeof location !== "undefined") {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "es") picked = q;
  }
  if (!picked && typeof localStorage !== "undefined") {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "en" || stored === "es") picked = stored;
    } catch { /* almacenamiento no disponible */ }
  }
  lang = picked || "es";
  if (picked && typeof localStorage !== "undefined") {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* almacenamiento no disponible */ }
  }
  syncLanguageURL();
  return lang;
}

export function applyStatic(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-aria-label]")) el.setAttribute("aria-label", t(el.dataset.i18nAriaLabel));
  for (const el of root.querySelectorAll("[data-i18n-title]")) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll("[data-i18n-content]")) el.setAttribute("content", t(el.dataset.i18nContent));
  if (root.documentElement) root.documentElement.lang = lang;
}
