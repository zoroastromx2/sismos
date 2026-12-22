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
];
