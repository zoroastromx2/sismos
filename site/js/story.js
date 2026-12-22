// Capítulos de la historia. Cada uno fija capas, corte, escala, tiempo y vista
// mediante el controlador que le pasa la app.
export const CHAPTERS = [
  {
    kicker: "01 · El catálogo",
    title: "Tres mil sismos en un bloque de corteza",
    body: "Cada punto marca el hipocentro de un sismo de magnitud 4.5 o mayor registrado por el USGS entre 2000 y 2025 en la caja 14–33°N, 118–86°O. Incluye México, Guatemala, El Salvador y Honduras. El color indica la profundidad a la que comenzó; el tamaño, la magnitud.",
    facts: ["3,015 sismos M 4.5+", "98 de M 6 o más · 12 de M 7 o más", "El mayor: M 8.2, Tehuantepec, 2017"],
    apply(c) {
      c.view("3d");
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.span("all");
      c.select(null);
    },
  },
  {
    kicker: "02 · Lo somero",
    title: "Ocho de cada diez, cerca de la superficie",
    body: "2,445 sismos (81 %) comenzaron a menos de 70 km. Se concentran en la costa del Pacífico, de Colima a Chiapas, y en el Golfo de California, donde fallas transformantes separan la península del continente. En la vista 3D, los puntos tenues son sismos ocultos bajo el relieve: activa «Levantar superficie» o desactiva «Tierra» para verlos.",
    facts: ["2,445 sismos a menos de 70 km (81 %)", "395 entre 70 y 150 km", "175 entre 150 y 300 km"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(null);
      c.view("map");
    },
  },
  {
    kicker: "03 · La losa",
    title: "La losa de Cocos se hunde hacia el noreste",
    body: "570 sismos (19 %) ocurrieron entre 70 y 300 km de profundidad. Casi todos se agrupan entre 14 y 18°N, bajo Chiapas y Guatemala: 548 en esa franja y solo 2 al norte de 19°N. El corte a 15.4°N, visto desde el sur, muestra la losa de Cocos del modelo Slab2 (contornos cada 50 km) inclinándose bajo el continente. Slab2 es una interpretación, no una medición.",
    facts: ["570 sismos entre 70 y 300 km", "548 entre 14 y 18°N · 2 al norte de 19°N", "Corte a 15.4°N · oeste → este"],
    apply(c) {
      c.layers({ terrain: true, slab: true, volcanoes: true, plates: true, labels: false });
      c.depthScale(1);
      c.lift(0);
      c.cut({ on: true, dir: "ew", lat: 15.4 });
      c.span("all");
      c.select(null);
      c.view("section");
    },
  },
  {
    kicker: "04 · El límite",
    title: "Nada más profundo que 300 km",
    body: "En Japón, 14 sismos superan los 300 km y el más profundo llega a 561 km. En esta caja ninguno alcanza los 300 km: el máximo es 283.7 km, en Guatemala, y en México 261 km, en Chiapas (mayo de 2025). Con «Profundidad ×2» activa, el bloque se estira y la losa y los sismos se separan. El corte a 14.4°N pasa junto al sismo más profundo de la caja.",
    facts: ["Máximo en la caja: 283.7 km (Guatemala)", "Máximo en México: 261 km (Chiapas, 2025)", "0 sismos de 300 km o más"],
    apply(c) {
      c.layers({ terrain: true, slab: true, volcanoes: true, plates: true, labels: false });
      c.lift(0);
      c.cut({ on: true, dir: "ew", lat: 14.4 });
      c.depthScale(2);
      c.span("all");
      c.select(null);
      c.view("section");
    },
  },
  {
    kicker: "05 · 2017",
    title: "Dos terremotos en once días",
    body: "2017 reúne 282 sismos (9.4 % del total). El 8 de septiembre, un M 8.2 comenzó a 47 km bajo Tehuantepec; once días después, el 19 de septiembre, un M 7.1 lo hizo a 48 km cerca de Puebla. Ambos fueron intraplaca: ocurrieron dentro de la losa, no en la interfaz entre placas. La línea de tiempo muestra septiembre de 2017.",
    facts: ["282 sismos en 2017", "8 sep · M 8.2 · 47 km", "19 sep · M 7.1 · 48 km"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("sep2017");
      c.select(c.featured.tehuantepec ?? null);
      c.view("3d");
    },
  },
  {
    kicker: "06 · El noroeste",
    title: "El Golfo de California no es subducción",
    body: "Al noroeste, entre la península de Baja California y el continente (lon < −108.5°, lat > 22°N), hay 424 sismos en el catálogo y todos son superficiales: ninguno pasa de 70 km. Ahí la península se separa del continente por fallas transformantes y extensionales, no por una losa que se hunde. La superficie está levantada para dejar ver los sismos. El 4 de abril de 2010, un M 7.2 (Sierra El Mayor) comenzó a 10 km de profundidad; el botón «abr 2010» de la línea de tiempo muestra ese mes.",
    facts: ["424 sismos · todos a menos de 70 km", "Máximo: M 7.2 · 10 km · 4 abr 2010", "Fallas transformantes y extensionales"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(65);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(c.featured.sierra2010 ?? null);
      c.view("gulf");
    },
  },
  {
    kicker: "07 · Magnitud y profundidad",
    title: "Los grandes no son los profundos",
    body: "Los 12 sismos de M 7 o más de la caja comenzaron a menos de 50 km: entre 10 y 48 km. Ninguno alcanzó los 70 km. Solo 16 de los 98 sismos de M 6 o más ocurrieron a 70 km o más, y el mayor de ellos fue un M 6.2 en Guatemala a 272 km. Los sismos grandes se concentran cerca de la superficie, en la interfaz entre placas o dentro de la corteza; la losa profunda produce sismos moderados.",
    facts: ["12 de M 7+ · todos a menos de 50 km", "16 de 98 M 6+ a 70 km o más", "M 6+ más profundo: M 6.2 a 272 km (Guatemala)"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(c.featured.michoacan ?? null);
      c.view("3d");
    },
  },
  {
    kicker: "08 · 2025",
    title: "Un año reciente, día a día",
    body: "En 2025 el catálogo registró 99 sismos M 4.5+: 75 a menos de 70 km y 24 entre 70 y 300 km. El mayor fue un M 6.2 cerca de Aquila, Michoacán, el 12 de enero, a 39 km; el más profundo, un M 5.8 en Chiapas el 5 de mayo, a 261 km, el sismo más profundo en México de todo el periodo. La línea de tiempo recorre el año día a día.",
    facts: ["99 sismos en 2025", "Mayor: M 6.2 · Aquila, Michoacán · 39 km", "Más profundo en México: M 5.8 · 261 km · 5 may"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("2025");
      c.select(c.featured.chiapas2025 ?? null);
      c.view("map");
    },
  },
  {
    kicker: "09 · Mecanismos focales",
    title: "Inversas, normales y transcurrentes",
    body: "Los 98 sismos de M 6 o más tienen tensor de momento del USGS; la bola de playa muestra cómo se movió la falla. 30 son inversos (compresión, sobre todo en la costa del Pacífico), 22 normales (extensión; 10 de ellos a 70 km o más, dentro de la losa) y 46 transcurrentes (fallas de rumbo; 19 en el Golfo de California y 14 en el centro). El M 8.2 de Tehuantepec (2017) y el M 7.1 de Puebla fueron normales; los grandes de la costa —Michoacán 2022, Pinotepa 2018, Acapulco 2021— son inversos. La línea de tiempo y el filtro quedan en M 6+ para ver solo estos sismos.",
    facts: ["30 inversos · 22 normales · 46 transcurrentes", "19 transcurrentes en el Golfo de California", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: inverso"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true, mechanisms: true });
      c.minMag(6);
      c.span("all");
      c.select(c.featured.tehuantepec ?? null);
      c.view("map");
    },
  },
  {
    kicker: "10 · Ruptura finita",
    title: "Cómo se rompió Tehuantepec en 99 segundos",
    body: "El 8 de septiembre de 2017, el M 8.2 de Tehuantepec rompió una franja de 240 km de largo por 79 km de ancho, casi vertical (rumbo 314°, inclinación 81°), entre 13 y 91 km de profundidad. El modelo de ruptura finita del USGS divide la falla en 192 parches: cada uno se ilumina cuando empieza a deslizarse (entre 2 y 92 s) y el color indica el deslizamiento, de amarillo a rojo hasta 17.3 m. La Tierra está apagada para ver la falla y la costa; la línea de tiempo muestra septiembre de 2017 con sus tres sismos de M 6+: el M 8.2 y el M 6.1 de Ixtepec en el encuadre, y el M 7.1 de Puebla al noroeste, fuera de él. Pulsa «Animar» para repetir la ruptura.",
    facts: ["192 parches · 240 × 79 km", "Deslizamiento máximo: 17.3 m", "Duración: 98.8 s · t = 2–92 s"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: false, slab: false, volcanoes: false, plates: false, labels: true, mechanisms: false, rupture: true });
      c.minMag(6);
      c.span("sep2017");
      c.select(null);
      c.view("rupture");
      c.rupture();
    },
  },
  {
    kicker: "Especial · 19 sep 1985",
    title: "El epicentro lejos, el desastre en la capital",
    body: "El 19 de septiembre de 1985, a las 13:17 UTC (07:17 hora local), un M 8.0 rompió la interfaz entre las placas de Cocos y Norteamérica frente a las costas de Michoacán, a 27.9 km de profundidad. El epicentro estaba a unos 384 km en línea recta de Ciudad de México, pero la capital se construyó sobre antiguos lagos: los suelos blandos amplificaron las ondas y allí se concentró gran parte del daño. La noche del 20 de septiembre (21 de septiembre UTC) un M 7.6 sacudió la misma región. La línea de tiempo recorre el primer mes (18 sismos M 4.5+; 33 hasta fines de 1985) y la línea punteada une el epicentro con la capital.",
    facts: ["M 8.0 · 19 sep 1985 · 27.9 km · falla inversa", "384 km del epicentro a Ciudad de México", "Réplica: M 7.6 · 21 sep 1985 UTC"],
    apply(c) {
      c.history(true);
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: false, plates: true, labels: true, mechanisms: false, rupture: false });
      c.minMag(4.5);
      c.span("sep1985");
      c.select(c.historyFeatured.mainshock);
      c.view("map1985");
    },
  },
  {
    kicker: "12 · Casualidades",
    title: "Tres veces el 19 de septiembre",
    body: "El 19 de septiembre de 1985 un M 8.0 golpeó Michoacán; el 19 de septiembre de 2017, un M 7.1 cerca de Puebla; y el 19 de septiembre de 2022, un M 7.6 en Michoacán. Los tres cayeron el mismo día del calendario (en 2017 y 2022, casi a la misma hora local). En el catálogo 2000–2025 hay 12 sismos M 7+ y dos cayeron un 19 de septiembre; el 8 de septiembre también tiene dos (2017 y 2021). ¿Casualidad? Sí: no hay un mecanismo físico que ate los sismos al calendario. Si se fija la fecha de antemano, que dos de los 12 M 7+ caigan en un día concreto es ≈ 1 entre 2,000; pero con 12 fechas repartidas en el año, la probabilidad de que algún par comparta día es ≈ 17 %, como en el problema del cumpleaños. El 19 de septiembre es también la fecha del simulacro nacional, y por eso las coincidencias se recuerdan más. El 19 de septiembre no es la fecha con más sismos del catálogo: tiene 19; el 8 de septiembre tiene 73.",
    facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 de los 12 M 7+ del catálogo, un 19 sep", "≈ 1 entre 2,000 por fecha fija · ≈ 17 % algún par"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: false, plates: true, labels: true, mechanisms: false, rupture: false });
      c.minMag(7);
      c.span("all");
      c.select(null);
      c.view("map1985");
      c.sep19(true);
    },
  },
  {
    kicker: "13 · El catálogo en el tiempo",
    title: "Veintiséis años en una línea de tiempo",
    body: "El catálogo reúne 3,015 sismos M 4.5+ entre 2000 y 2025: un promedio de 116 al año. La mayoría de los años ronda entre 80 y 130, pero algunos se disparan: 2017 tuvo 282 (9.4 % del total) por los sismos de Tehuantepec y Puebla y sus réplicas; 2012 llegó a 189 y 2007 a 149. El año más tranquilo fue 2003, con 61. La animación recorre los 26 años mes a mes; pulsa «Reproducir» para verlo de nuevo.",
    facts: ["3,015 sismos · 116 al año en promedio", "2017: 282 sismos (9.4 %)", "Mínimo: 61 en 2003 · máximo: 282 en 2017"],
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true, mechanisms: false, rupture: false });
      c.minMag(4.5);
      c.span("all");
      c.select(null);
      c.view("map");
      c.playAll();
    },
  },
];
