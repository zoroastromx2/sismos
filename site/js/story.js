// Capítulos de la historia. Cada capítulo fija capas, corte, escala, tiempo y vista
// mediante el controlador que le pasa la app; el texto está en español e inglés.
export const CHAPTERS = [
  {
    apply(c) {
      c.view("3d");
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.span("all");
      c.select(null);
    },
    es: {
      kicker: "01 · El catálogo",
      title: "Tres mil sismos en un bloque de corteza",
      body: "Cada punto marca el hipocentro de un sismo de magnitud 4.5 o mayor registrado por el USGS entre 2000 y 2025 en la caja 14–33°N, 118–86°O. Incluye México, Guatemala, El Salvador y Honduras. El color indica la profundidad a la que comenzó; el tamaño, la magnitud.",
      facts: ["3,015 sismos M 4.5+", "98 de M 6 o más · 12 de M 7 o más", "El mayor: M 8.2, Tehuantepec, 2017"],
    },
    en: {
      kicker: "01 · The catalog",
      title: "Three thousand earthquakes in a block of crust",
      body: "Every dot marks the hypocenter of an earthquake of magnitude 4.5 or greater recorded by the USGS between 2000 and 2025 in the box 14–33°N, 118–86°W. It includes Mexico, Guatemala, El Salvador and Honduras. The color shows the depth at which it began; the size, its magnitude.",
      facts: ["3,015 earthquakes M 4.5+", "98 of M 6 or more · 12 of M 7 or more", "The largest: M 8.2, Tehuantepec, 2017"],
    },
  },
  {
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(null);
      c.view("map");
    },
    es: {
      kicker: "02 · Lo somero",
      title: "Ocho de cada diez, cerca de la superficie",
      body: "2,445 sismos (81 %) comenzaron a menos de 70 km. Se concentran en la costa del Pacífico, de Colima a Chiapas, y en el Golfo de California, donde fallas transformantes separan la península del continente. En la vista 3D, los puntos tenues son sismos ocultos bajo el relieve: activa «Levantar superficie» o desactiva «Tierra» para verlos.",
      facts: ["2,445 sismos a menos de 70 km (81 %)", "395 entre 70 y 150 km", "175 entre 150 y 300 km"],
    },
    en: {
      kicker: "02 · The shallow ones",
      title: "Eight in ten, close to the surface",
      body: "2,445 earthquakes (81%) began less than 70 km down. They cluster along the Pacific coast, from Colima to Chiapas, and in the Gulf of California, where transform faults separate the peninsula from the mainland. In the 3D view, faint dots are earthquakes hidden beneath the relief: turn on “Lift surface” or turn off “Land” to see them.",
      facts: ["2,445 earthquakes shallower than 70 km (81%)", "395 between 70 and 150 km", "175 between 150 and 300 km"],
    },
  },
  {
    apply(c) {
      c.layers({ terrain: true, slab: true, volcanoes: true, plates: true, labels: false });
      c.depthScale(1);
      c.lift(0);
      c.cut({ on: true, dir: "ew", lat: 15.4 });
      c.span("all");
      c.select(null);
      c.view("section");
    },
    es: {
      kicker: "03 · La losa",
      title: "La losa de Cocos se hunde hacia el noreste",
      body: "570 sismos (19 %) ocurrieron entre 70 y 300 km de profundidad. Casi todos se agrupan entre 14 y 18°N, bajo Chiapas y Guatemala: 548 en esa franja y solo 2 al norte de 19°N. El corte a 15.4°N, visto desde el sur, muestra la losa de Cocos del modelo Slab2 (contornos cada 50 km) inclinándose bajo el continente. Slab2 es una interpretación, no una medición.",
      facts: ["570 sismos entre 70 y 300 km", "548 entre 14 y 18°N · 2 al norte de 19°N", "Corte a 15.4°N · oeste → este"],
    },
    en: {
      kicker: "03 · The slab",
      title: "The Cocos slab sinks to the northeast",
      body: "570 earthquakes (19%) occurred between 70 and 300 km deep. Almost all cluster between 14 and 18°N, beneath Chiapas and Guatemala: 548 in that band and only 2 north of 19°N. The cut at 15.4°N, viewed from the south, shows the Cocos slab of the Slab2 model (contours every 50 km) dipping beneath the continent. Slab2 is an interpretation, not a measurement.",
      facts: ["570 earthquakes between 70 and 300 km", "548 between 14 and 18°N · 2 north of 19°N", "Cut at 15.4°N · west → east"],
    },
  },
  {
    apply(c) {
      c.layers({ terrain: true, slab: true, volcanoes: true, plates: true, labels: false });
      c.lift(0);
      c.cut({ on: true, dir: "ew", lat: 14.4 });
      c.depthScale(2);
      c.span("all");
      c.select(null);
      c.view("section");
    },
    es: {
      kicker: "04 · El límite",
      title: "Nada más profundo que 300 km",
      body: "En Japón, 14 sismos superan los 300 km y el más profundo llega a 561 km. En esta caja ninguno alcanza los 300 km: el máximo es 283.7 km, en Guatemala, y en México 261 km, en Chiapas (mayo de 2025). Con «Profundidad ×2» activa, el bloque se estira y la losa y los sismos se separan. El corte a 14.4°N pasa junto al sismo más profundo de la caja.",
      facts: ["Máximo en la caja: 283.7 km (Guatemala)", "Máximo en México: 261 km (Chiapas, 2025)", "0 sismos de 300 km o más"],
    },
    en: {
      kicker: "04 · The limit",
      title: "Nothing deeper than 300 km",
      body: "In Japan, 14 earthquakes exceed 300 km and the deepest reaches 561 km. In this box none reaches 300 km: the maximum is 283.7 km, in Guatemala, and in Mexico 261 km, in Chiapas (May 2025). With “Depth ×2” on, the block stretches and the slab and earthquakes separate. The cut at 14.4°N passes next to the deepest earthquake in the box.",
      facts: ["Maximum in the box: 283.7 km (Guatemala)", "Maximum in Mexico: 261 km (Chiapas, 2025)", "0 earthquakes of 300 km or more"],
    },
  },
  {
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("sep2017");
      c.select(c.featured.tehuantepec ?? null);
      c.view("3d");
    },
    es: {
      kicker: "05 · 2017",
      title: "Dos terremotos en once días",
      body: "2017 reúne 282 sismos (9.4 % del total). El 8 de septiembre, un M 8.2 comenzó a 47 km bajo Tehuantepec; once días después, el 19 de septiembre, un M 7.1 lo hizo a 48 km cerca de Puebla. Ambos fueron intraplaca: ocurrieron dentro de la losa, no en la interfaz entre placas. La línea de tiempo muestra septiembre de 2017.",
      facts: ["282 sismos en 2017", "8 sep · M 8.2 · 47 km", "19 sep · M 7.1 · 48 km"],
    },
    en: {
      kicker: "05 · 2017",
      title: "Two earthquakes in eleven days",
      body: "2017 holds 282 earthquakes (9.4% of the total). On September 8, an M 8.2 began 47 km beneath Tehuantepec; eleven days later, on September 19, an M 7.1 did so 48 km down near Puebla. Both were intraslab: they occurred inside the slab, not at the interface between plates. The timeline shows September 2017.",
      facts: ["282 earthquakes in 2017", "Sep 8 · M 8.2 · 47 km", "Sep 19 · M 7.1 · 48 km"],
    },
  },
  {
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(65);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(c.featured.sierra2010 ?? null);
      c.view("gulf");
    },
    es: {
      kicker: "06 · El noroeste",
      title: "El Golfo de California no es subducción",
      body: "Al noroeste, entre la península de Baja California y el continente (lon < −108.5°, lat > 22°N), hay 424 sismos en el catálogo y todos son superficiales: ninguno pasa de 70 km. Ahí la península se separa del continente por fallas transformantes y extensionales, no por una losa que se hunde. La superficie está levantada para dejar ver los sismos. El 4 de abril de 2010, un M 7.2 (Sierra El Mayor) comenzó a 10 km de profundidad; el botón «abr 2010» de la línea de tiempo muestra ese mes.",
      facts: ["424 sismos · todos a menos de 70 km", "Máximo: M 7.2 · 10 km · 4 abr 2010", "Fallas transformantes y extensionales"],
    },
    en: {
      kicker: "06 · The northwest",
      title: "The Gulf of California is not subduction",
      body: "To the northwest, between the Baja California peninsula and the mainland (lon < −108.5°, lat > 22°N), there are 424 earthquakes in the catalog and all are shallow: none exceeds 70 km. There the peninsula pulls away from the mainland along transform and extensional faults, not a sinking slab. The surface is lifted to reveal the earthquakes. On April 4, 2010, an M 7.2 (Sierra El Mayor) began 10 km deep; the “Apr 2010” timeline button shows that month.",
      facts: ["424 earthquakes · all shallower than 70 km", "Maximum: M 7.2 · 10 km · Apr 4, 2010", "Transform and extensional faults"],
    },
  },
  {
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("all");
      c.select(c.featured.michoacan ?? null);
      c.view("3d");
    },
    es: {
      kicker: "07 · Magnitud y profundidad",
      title: "Los grandes no son los profundos",
      body: "Los 12 sismos de M 7 o más de la caja comenzaron a menos de 50 km: entre 10 y 48 km. Ninguno alcanzó los 70 km. Solo 16 de los 98 sismos de M 6 o más ocurrieron a 70 km o más, y el mayor de ellos fue un M 6.2 en Guatemala a 272 km. Los sismos grandes se concentran cerca de la superficie, en la interfaz entre placas o dentro de la corteza; la losa profunda produce sismos moderados.",
      facts: ["12 de M 7+ · todos a menos de 50 km", "16 de 98 M 6+ a 70 km o más", "M 6+ más profundo: M 6.2 a 272 km (Guatemala)"],
    },
    en: {
      kicker: "07 · Magnitude and depth",
      title: "The big ones are not the deep ones",
      body: "All 12 earthquakes of M 7 or more in the box began less than 50 km down: between 10 and 48 km. None reached 70 km. Only 16 of the 98 earthquakes of M 6 or more occurred at 70 km or deeper, and the largest of them was an M 6.2 in Guatemala at 272 km. Large earthquakes cluster near the surface, at the plate interface or within the crust; the deep slab produces moderate earthquakes.",
      facts: ["12 of M 7+ · all shallower than 50 km", "16 of 98 M 6+ at 70 km or deeper", "Deepest M 6+: M 6.2 at 272 km (Guatemala)"],
    },
  },
  {
    apply(c) {
      c.cut({ on: false, dir: "ew", lat: 15.4, lon: -97 });
      c.depthScale(1);
      c.lift(0);
      c.layers({ terrain: true, slab: false, volcanoes: true, plates: true, labels: true });
      c.span("2025");
      c.select(c.featured.chiapas2025 ?? null);
      c.view("map");
    },
    es: {
      kicker: "08 · 2025",
      title: "Un año reciente, día a día",
      body: "En 2025 el catálogo registró 99 sismos M 4.5+: 75 a menos de 70 km y 24 entre 70 y 300 km. El mayor fue un M 6.2 cerca de Aquila, Michoacán, el 12 de enero, a 39 km; el más profundo, un M 5.8 en Chiapas el 5 de mayo, a 261 km, el sismo más profundo en México de todo el periodo. La línea de tiempo recorre el año día a día.",
      facts: ["99 sismos en 2025", "Mayor: M 6.2 · Aquila, Michoacán · 39 km", "Más profundo en México: M 5.8 · 261 km · 5 may"],
    },
    en: {
      kicker: "08 · 2025",
      title: "A recent year, day by day",
      body: "In 2025 the catalog recorded 99 earthquakes M 4.5+: 75 shallower than 70 km and 24 between 70 and 300 km. The largest was an M 6.2 near Aquila, Michoacán, on January 12, at 39 km; the deepest, an M 5.8 in Chiapas on May 5, at 261 km, the deepest earthquake in Mexico in the whole period. The timeline runs through the year day by day.",
      facts: ["99 earthquakes in 2025", "Largest: M 6.2 · Aquila, Michoacán · 39 km", "Deepest in Mexico: M 5.8 · 261 km · May 5"],
    },
  },
  {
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
    es: {
      kicker: "09 · Mecanismos focales",
      title: "Inversas, normales y transcurrentes",
      body: "Los 98 sismos de M 6 o más tienen tensor de momento del USGS; la bola de playa muestra cómo se movió la falla. 30 son inversos (compresión, sobre todo en la costa del Pacífico), 22 normales (extensión; 10 de ellos a 70 km o más, dentro de la losa) y 46 transcurrentes (fallas de rumbo; 19 en el Golfo de California y 14 en el centro). El M 8.2 de Tehuantepec (2017) y el M 7.1 de Puebla fueron normales; los grandes de la costa —Michoacán 2022, Pinotepa 2018, Acapulco 2021— son inversos. La línea de tiempo y el filtro quedan en M 6+ para ver solo estos sismos.",
      facts: ["30 inversos · 22 normales · 46 transcurrentes", "19 transcurrentes en el Golfo de California", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: inverso"],
    },
    en: {
      kicker: "09 · Focal mechanisms",
      title: "Reverse, normal and strike-slip",
      body: "All 98 earthquakes of M 6 or more have a USGS moment tensor; the beach ball shows how the fault moved. 30 are reverse (compression, mainly along the Pacific coast), 22 normal (extension; 10 of them at 70 km or deeper, inside the slab) and 46 strike-slip (19 in the Gulf of California and 14 in the center). The M 8.2 Tehuantepec (2017) and M 7.1 Puebla were normal; the large coastal ones —Michoacán 2022, Pinotepa 2018, Acapulco 2021— are reverse. The timeline and filter stay at M 6+ to show only these earthquakes.",
      facts: ["30 reverse · 22 normal · 46 strike-slip", "19 strike-slip in the Gulf of California", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: reverse"],
    },
  },
  {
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
    es: {
      kicker: "10 · Ruptura finita",
      title: "Cómo se rompió Tehuantepec en 99 segundos",
      body: "El 8 de septiembre de 2017, el M 8.2 de Tehuantepec rompió una franja de 240 km de largo por 79 km de ancho, casi vertical (rumbo 314°, inclinación 81°), entre 13 y 91 km de profundidad. El modelo de ruptura finita del USGS divide la falla en 192 parches: cada uno se ilumina cuando empieza a deslizarse (entre 2 y 92 s) y el color indica el deslizamiento, de amarillo a rojo hasta 17.3 m. La Tierra está apagada para ver la falla y la costa; la línea de tiempo muestra septiembre de 2017 con sus tres sismos de M 6+: el M 8.2 y el M 6.1 de Ixtepec en el encuadre, y el M 7.1 de Puebla al noroeste, fuera de él. Pulsa «Animar» para repetir la ruptura.",
      facts: ["192 parches · 240 × 79 km", "Deslizamiento máximo: 17.3 m", "Duración: 98.8 s · t = 2–92 s"],
    },
    en: {
      kicker: "10 · Finite rupture",
      title: "How Tehuantepec broke in 99 seconds",
      body: "On September 8, 2017, the M 8.2 Tehuantepec earthquake ruptured a strip 240 km long by 79 km wide, almost vertical (strike 314°, dip 81°), between 13 and 91 km deep. The USGS finite-fault model divides the fault into 192 patches: each lights up when it starts to slip (between 2 and 92 s) and the color shows slip, from yellow to red up to 17.3 m. Land is turned off to show the fault and the coast; the timeline shows September 2017 with its three M 6+ earthquakes: the M 8.2 and the M 6.1 Ixtepec in frame, and the M 7.1 Puebla to the northwest, outside it. Press “Animate” to replay the rupture.",
      facts: ["192 patches · 240 × 79 km", "Maximum slip: 17.3 m", "Duration: 98.8 s · t = 2–92 s"],
    },
  },
  {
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
    es: {
      kicker: "Especial · 19 sep 1985",
      title: "El epicentro lejos, el desastre en la capital",
      body: "El 19 de septiembre de 1985, a las 13:17 UTC (07:17 hora local), un M 8.0 rompió la interfaz entre las placas de Cocos y Norteamérica frente a las costas de Michoacán, a 27.9 km de profundidad. El epicentro estaba a unos 384 km en línea recta de Ciudad de México, pero la capital se construyó sobre antiguos lagos: los suelos blandos amplificaron las ondas y allí se concentró gran parte del daño. La noche del 20 de septiembre (21 de septiembre UTC) un M 7.6 sacudió la misma región. La línea de tiempo recorre el primer mes (18 sismos M 4.5+; 33 hasta fines de 1985) y la línea punteada une el epicentro con la capital.",
      facts: ["M 8.0 · 19 sep 1985 · 27.9 km · falla inversa", "384 km del epicentro a Ciudad de México", "Réplica: M 7.6 · 21 sep 1985 UTC"],
    },
    en: {
      kicker: "Special · Sep 19, 1985",
      title: "The epicenter far away, the disaster in the capital",
      body: "On September 19, 1985, at 13:17 UTC (07:17 local time), an M 8.0 ruptured the interface between the Cocos and North American plates off the coast of Michoacán, at 27.9 km depth. The epicenter was about 384 km in a straight line from Mexico City, but the capital was built on ancient lake beds: soft soils amplified the waves and most of the damage concentrated there. On the night of September 20 (September 21 UTC) an M 7.6 shook the same region. The timeline runs through the first month (18 earthquakes M 4.5+; 33 by the end of 1985) and the dashed line joins the epicenter to the capital.",
      facts: ["M 8.0 · Sep 19, 1985 · 27.9 km · reverse fault", "384 km from the epicenter to Mexico City", "Aftershock: M 7.6 · Sep 21, 1985 UTC"],
    },
  },
  {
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
    es: {
      kicker: "12 · Casualidades",
      title: "Tres veces el 19 de septiembre",
      body: "El 19 de septiembre de 1985 un M 8.0 golpeó Michoacán; el 19 de septiembre de 2017, un M 7.1 cerca de Puebla; y el 19 de septiembre de 2022, un M 7.6 en Michoacán. Los tres cayeron el mismo día del calendario (en 2017 y 2022, casi a la misma hora local). En el catálogo 2000–2025 hay 12 sismos M 7+ y dos cayeron un 19 de septiembre; el 8 de septiembre también tiene dos (2017 y 2021). ¿Casualidad? Sí: no hay un mecanismo físico que ate los sismos al calendario. Si se fija la fecha de antemano, que dos de los 12 M 7+ caigan en un día concreto es ≈ 1 entre 2,000; pero con 12 fechas repartidas en el año, la probabilidad de que algún par comparta día es ≈ 17 %, como en el problema del cumpleaños. El 19 de septiembre es también la fecha del simulacro nacional, y por eso las coincidencias se recuerdan más. El 19 de septiembre no es la fecha con más sismos del catálogo: tiene 19; el 8 de septiembre tiene 73.",
      facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 de los 12 M 7+ del catálogo, un 19 sep", "≈ 1 entre 2,000 por fecha fija · ≈ 17 % algún par"],
    },
    en: {
      kicker: "12 · Coincidences",
      title: "Three times on September 19",
      body: "On September 19, 1985 an M 8.0 struck Michoacán; on September 19, 2017, an M 7.1 near Puebla; and on September 19, 2022, an M 7.6 in Michoacán. All three fell on the same calendar day (in 2017 and 2022, almost at the same local time). In the 2000–2025 catalog there are 12 M 7+ earthquakes and two fell on a September 19; September 8 also has two (2017 and 2021). Coincidence? Yes: there is no physical mechanism tying earthquakes to the calendar. If the date is fixed in advance, two of the 12 M 7+ falling on a given day is ≈ 1 in 2,000; but with 12 dates spread through the year, the probability that some pair shares a day is ≈ 17%, like the birthday problem. September 19 is also the date of the national drill, which is why the coincidences are remembered more. September 19 is not the date with the most earthquakes in the catalog: it has 19; September 8 has 73.",
      facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 of the 12 M 7+ in the catalog, on a Sep 19", "≈ 1 in 2,000 for a fixed date · ≈ 17% for any pair"],
    },
  },
  {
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
    es: {
      kicker: "13 · El catálogo en el tiempo",
      title: "Veintiséis años en una línea de tiempo",
      body: "El catálogo reúne 3,015 sismos M 4.5+ entre 2000 y 2025: un promedio de 116 al año. La mayoría de los años ronda entre 80 y 130, pero algunos se disparan: 2017 tuvo 282 (9.4 % del total) por los sismos de Tehuantepec y Puebla y sus réplicas; 2012 llegó a 189 y 2007 a 149. El año más tranquilo fue 2003, con 61. La animación recorre los 26 años mes a mes; pulsa «Reproducir» para verlo de nuevo.",
      facts: ["3,015 sismos · 116 al año en promedio", "2017: 282 sismos (9.4 %)", "Mínimo: 61 en 2003 · máximo: 282 en 2017"],
    },
    en: {
      kicker: "13 · The catalog over time",
      title: "Twenty-six years on a timeline",
      body: "The catalog gathers 3,015 earthquakes M 4.5+ between 2000 and 2025: an average of 116 per year. Most years hover between 80 and 130, but some spike: 2017 had 282 (9.4% of the total) because of the Tehuantepec and Puebla earthquakes and their aftershocks; 2012 reached 189 and 2007 reached 149. The quietest year was 2003, with 61. The animation runs through the 26 years month by month; press “Play” to watch it again.",
      facts: ["3,015 earthquakes · 116 per year on average", "2017: 282 earthquakes (9.4%)", "Minimum: 61 in 2003 · maximum: 282 in 2017"],
    },
  },
];
