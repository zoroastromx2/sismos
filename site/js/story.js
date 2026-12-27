// Capítulos de la historia. Cada capítulo fija capas, corte, escala, tiempo y vista
// mediante el controlador que le pasa la app; el texto está en español, náhuatl, inglés y portugués.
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
    nhe: {
      kicker: "01 · Nopa catálogo",
      title: "Eyi mil tlalolinilistli ipan corteza",
      body: "Sesen punto kiixnextia nopa hipocentro tlen se tlalolinilistli tlen 4.5 o más ueyi tlen ki ijkuilok nopa USGS tlen 2000 uan 2025 ipan nopa kuauitl 14–33°N, 118–86°O. Ni tlali eltok México, Guatemala, El Salvador uan Honduras. Nopa color kinextia nopa uejkapan tlen eltok tlatsintla tlen tlali kampa pejki nopa tlalolinilistli; nopa punto kiixnextia iueyitilis nopa tlalolinilistli.",
      facts: ["3,015 tlalolinilistli M 4.5+", "98 tlen M 6 o más · 12 tlen M 7 o más", "Nopa tlen más ueyi: M 8.2, Tehuantepec, 2017"],
    },
    en: {
      kicker: "01 · The catalog",
      title: "Three thousand earthquakes in a block of crust",
      body: "Every dot marks the hypocenter of an earthquake of magnitude 4.5 or greater recorded by the USGS between 2000 and 2025 in the box 14–33°N, 118–86°W. It includes Mexico, Guatemala, El Salvador and Honduras. The color shows the depth at which it began; the size, its magnitude.",
      facts: ["3,015 earthquakes M 4.5+", "98 of M 6 or more · 12 of M 7 or more", "The largest: M 8.2, Tehuantepec, 2017"],
    },
    pt: {
      kicker: "01 · O catálogo",
      title: "Três mil sismos em um bloco de crosta",
      body: "Cada ponto marca o hipocentro de um sismo de magnitude 4.5 ou maior registrado pelo USGS entre 2000 e 2025 na caixa 14–33°N, 118–86°O. Inclui México, Guatemala, El Salvador e Honduras. A cor indica a profundidade em que começou; o tamanho, a magnitude.",
      facts: ["3.015 sismos M 4.5+", "98 de M 6 ou mais · 12 de M 7 ou mais", "O maior: M 8.2, Tehuantepec, 2017"],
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
    nhe: {
      kicker: "02 · Tlalolinilistli tlen amo uejka",
      title: "Chikueyi tlen majtlaktli, nechka tlali",
      body: "2,445 tlalolinilistli (81%) pejki ipan tlali tlen axpano 70 km tlatsintla tlen tlali. Mosentilijtokej iteno nopa ueyi atl Pacífico, tlen Colima hasta Chiapas, uan ipan nopa Golfo de California, kampa nopa fallas de transformación kiiyokatlaliaj nopa península tlen nopa tlali. Ipan nopa 3D tlachialistli, nopa puntos tlen amo tlauel chikauak elij tlalolinilistli tlen motlatijtok tlatsintla tlen tlali: xijtlali \"Raise Surface\" o xijtlamilti \"Earth\" para tikinitas.",
      facts: ["2,445 tlalolinilistli ika se uejkapan tlen axpano 70 km (81%)", "395 tlatlajko 70 uan 150 km", "175 tlatlajko 150 uan 300 km"],
    },
    en: {
      kicker: "02 · The shallow ones",
      title: "Eight in ten, close to the surface",
      body: "2,445 earthquakes (81%) began less than 70 km down. They cluster along the Pacific coast, from Colima to Chiapas, and in the Gulf of California, where transform faults separate the peninsula from the mainland. In the 3D view, faint dots are earthquakes hidden beneath the relief: turn on “Lift surface” or turn off “Land” to see them.",
      facts: ["2,445 earthquakes shallower than 70 km (81%)", "395 between 70 and 150 km", "175 between 150 and 300 km"],
    },
    pt: {
      kicker: "02 · O raso",
      title: "Oito em cada dez, perto da superfície",
      body: "2.445 sismos (81%) começaram a menos de 70 km. Eles se concentram na costa do Pacífico, de Colima a Chiapas, e no Golfo da Califórnia, onde falhas transformantes separam a península do continente. Na visão 3D, os pontos tênues são sismos ocultos sob o relevo: ative «Levantar superfície» ou desative «Terra» para vê-los.",
      facts: ["2.445 sismos a menos de 70 km (81%)", "395 entre 70 e 150 km", "175 entre 150 e 300 km"],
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
    nhe: {
      kicker: "03 · Nopa losa",
      title: "Nopa placa tectónica Cocos temoua ika noreste",
      body: "570 tlalolinilistli (19%) panok tlatlajko 70 uan 300 km tlatsintla tlen tlali. Nechka nochi mosentlalijtokej tlatlajko 14 uan 18°N, tlatsintla tlen Chiapas uan Guatemala: 548 ipan nopa banda uan san 2 ika norte tlen 19°N. Nopa tlajko tlajko tlen 15.4°N, tlen kiitaj tlen sur, kinextia nopa placa tectónica Cocos tlen mosentlalijtok tlen nopa modelo Slab2 (contornos cada 50 km) tlen mokuepa tlatsintla tlen nopa continente. Slab2 elij se tlajtolkuepalistli tlen científico, ax se tlatamachiualistli tlen xitlauak.",
      facts: ["570 tlalolinilistli tlen 70 uan 300 km", "548 tlatlajko 14 uan 18°N · 2 ika norte tlen 19°N", "Xijtsontekontlali ipan 15.4°N · oeste → este"],
    },
    en: {
      kicker: "03 · The slab",
      title: "The Cocos slab sinks to the northeast",
      body: "570 earthquakes (19%) occurred between 70 and 300 km deep. Almost all cluster between 14 and 18°N, beneath Chiapas and Guatemala: 548 in that band and only 2 north of 19°N. The cut at 15.4°N, viewed from the south, shows the Cocos slab of the Slab2 model (contours every 50 km) dipping beneath the continent. Slab2 is an interpretation, not a measurement.",
      facts: ["570 earthquakes between 70 and 300 km", "548 between 14 and 18°N · 2 north of 19°N", "Cut at 15.4°N · west → east"],
    },
    pt: {
      kicker: "03 · A laje",
      title: "A laje de Cocos mergulha rumo ao nordeste",
      body: "570 sismos (19%) ocorreram entre 70 e 300 km de profundidade. Quase todos se agrupam entre 14 e 18°N, sob Chiapas e Guatemala: 548 nessa faixa e apenas 2 ao norte de 19°N. O corte a 15.4°N, visto do sul, mostra a laje de Cocos do modelo Slab2 (contornos a cada 50 km) inclinando-se sob o continente. Slab2 é uma interpretação, não uma medição.",
      facts: ["570 sismos entre 70 e 300 km", "548 entre 14 e 18°N · 2 ao norte de 19°N", "Corte a 15.4°N · oeste → leste"],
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
    nhe: {
      kicker: "04 · Nopa tlamilistli",
      title: "Axtleno tlen más uejkapantik tlen 300 km",
      body: "Ipan Japón, 14 tlalolinilistli kipiaj se uejkapan tlen 300 km, uan nopa tlalolinilistli tlen más uejkapantik ajsi 561 km tlatsintla tlen tlali. Ipan ni cuenca, ax onka se tlen ajsi 300 km tlatsintla tlen tlali: nopa tlauel uejka eltok 283.7 km ipan Guatemala, uan ipan México, 261 km ipan Chiapas (mayo 2025). Ika \"Profundidad ×2 \" tlen tekiti, nopa bloque moxitinia, uan nopa placa tectónica subductora uan tlalolinilistli moxeloa. Nopa tlajko tlajko tlen 14.4°N pano ipan nopa tlalolinilistli tlen más uejkapantik ipan nopa cuenca.",
      facts: ["Nopa tlali tlen más uejka eltok ipan ni tlali: 283.7 km (Guatemala)", "Máximo ipan México: 261 km (Chiapas, 2025)", "0 tlalolinilistli tlen 300 km o más"],
    },
    en: {
      kicker: "04 · The limit",
      title: "Nothing deeper than 300 km",
      body: "In Japan, 14 earthquakes exceed 300 km and the deepest reaches 561 km. In this box none reaches 300 km: the maximum is 283.7 km, in Guatemala, and in Mexico 261 km, in Chiapas (May 2025). With “Depth ×2” on, the block stretches and the slab and earthquakes separate. The cut at 14.4°N passes next to the deepest earthquake in the box.",
      facts: ["Maximum in the box: 283.7 km (Guatemala)", "Maximum in Mexico: 261 km (Chiapas, 2025)", "0 earthquakes of 300 km or more"],
    },
    pt: {
      kicker: "04 · O limite",
      title: "Nada mais profundo que 300 km",
      body: "No Japão, 14 sismos superam os 300 km, e o mais profundo chega a 561 km. Nesta caixa, nenhum atinge os 300 km: o máximo é 283,7 km, na Guatemala; no México, 261 km, em Chiapas (maio de 2025). Com «Profundidade ×2» ativa, o bloco se alonga, e a laje e os sismos se separam. O corte a 14.4°N passa junto ao sismo mais profundo da caixa.",
      facts: ["Máximo na caixa: 283,7 km (Guatemala)", "Máximo no México: 261 km (Chiapas, 2025)", "0 sismos de 300 km ou mais"],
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
    nhe: {
      kicker: "05 · 2017",
      title: "Ome tlalolinilistli ipan majtlaktli uan se tonali",
      body: "2017 onkayaya 282 tlalolinilistli (9.4% tlen nochi). Ipan 8 de septiembre, se M 8.2 tlalolinilistli pejki ipan se 47 km iuejkaka tlatsintla Tehuantepec; majtlaktli uan se tonali teipa, ipan 19 de septiembre, se M 7.1 tlalolinilistli pejki ipan se 48 km iuejkaka nechka Puebla. Nochi ome eliyayaj intraplata: mochijkej ipan nopa placa tectónica subductora, ax ipan nopa zona de contacto tlen nopa placas tectónicas. Nopa tonali kinextia septiembre 2017.",
      facts: ["282 tlalolinilistli ipan 2017", "8 Sep · M 8.2 · 47 km", "19 sep · M 7.1 · 48 km"],
    },
    en: {
      kicker: "05 · 2017",
      title: "Two earthquakes in eleven days",
      body: "2017 holds 282 earthquakes (9.4% of the total). On September 8, an M 8.2 began 47 km beneath Tehuantepec; eleven days later, on September 19, an M 7.1 did so 48 km down near Puebla. Both were intraslab: they occurred inside the slab, not at the interface between plates. The timeline shows September 2017.",
      facts: ["282 earthquakes in 2017", "Sep 8 · M 8.2 · 47 km", "Sep 19 · M 7.1 · 48 km"],
    },
    pt: {
      kicker: "05 · 2017",
      title: "Dois terremotos em onze dias",
      body: "2017 reúne 282 sismos (9,4% do total). Em 8 de setembro, um M 8.2 começou a 47 km sob Tehuantepec; onze dias depois, em 19 de setembro, um M 7.1 começou a 48 km perto de Puebla. Ambos foram intraplaca: ocorreram dentro da laje, não na interface entre placas. A linha do tempo mostra setembro de 2017.",
      facts: ["282 sismos em 2017", "8 set · M 8.2 · 47 km", "19 set · M 7.1 · 48 km"],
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
    nhe: {
      kicker: "06 · Nopa Noroeste",
      title: "Nopa Golfo de California ax eli se zona de subducción.",
      body: "Ipan noroeste, tlatlajko tlen nopa península Baja California uan nopa tlali (longitud < −108.5°, latitud > 22°N), onka 424 tlalolinilistli ipan nopa catálogo, nochi tlen amo uejka: nion se amo más uejkapantik tlen 70 km. Nopaya, nopa península moxeloa tlen nopa tlali ika fallas de transformación uan extensión, ax ika se placa tectónica subductora. Nopa mapa tlen eltok ipan tlali san kiketsa para kinextis nopa tlalolinilistli. Ipan 4 de abril de 2010, se M 7.2 (Sierra El Mayor) pejki ipan se 10 km iuejkaka; nopa botón \"Abr 2010\" ipan nopa lista tlen tonali kinextia nopa metstli.",
      facts: ["424 tlalolinilistli · nochi ipan se uejkapan tlen axpano 70 km", "Máximo: M 7.2 · 10 km · 4 de abril de 2010", "Fallas tlen laterales uan tlen tlajkoxelolistli"],
    },
    en: {
      kicker: "06 · The northwest",
      title: "The Gulf of California is not subduction",
      body: "To the northwest, between the Baja California peninsula and the mainland (lon < −108.5°, lat > 22°N), there are 424 earthquakes in the catalog and all are shallow: none exceeds 70 km. There the peninsula pulls away from the mainland along transform and extensional faults, not a sinking slab. The surface is lifted to reveal the earthquakes. On April 4, 2010, an M 7.2 (Sierra El Mayor) began 10 km deep; the “Apr 2010” timeline button shows that month.",
      facts: ["424 earthquakes · all shallower than 70 km", "Maximum: M 7.2 · 10 km · Apr 4, 2010", "Transform and extensional faults"],
    },
    pt: {
      kicker: "06 · O noroeste",
      title: "O Golfo da Califórnia não é subducção",
      body: "A noroeste, entre a península da Baja California e o continente (lon < −108.5°, lat > 22°N), há 424 sismos no catálogo e todos são superficiais: nenhum passa de 70 km. Ali, a península se separa do continente por falhas transformantes e extensionais, não por uma laje que afunda. A superfície está levantada para deixar os sismos à vista. Em 4 de abril de 2010, um M 7.2 (Sierra El Mayor) começou a 10 km de profundidade; o botão «abr 2010» da linha do tempo mostra esse mês.",
      facts: ["424 sismos · todos a menos de 70 km", "Máximo: M 7.2 · 10 km · 4 abr 2010", "Falhas transformantes e extensionais"],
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
    nhe: {
      kicker: "07 · Iueyitilis tlalolinilistli uan iuejkaka tlatsintla tlali",
      title: "Nopa tlalolinilistli tlen más ueyi ax eli tlen más uejkapantik.",
      body: "Nopa 12 tlalolinilistli tlen M 7 o achi más ipan nopa región pejki ipan tlauili tlen ax ajsi 50 km tlatsintla tlen tlali, tlen 10 uan 48 km. Axaka ajsito ipan 70 km iuejkaka. San 16 tlen nopa 98 tlalolinilistli tlen M 6 panok ipan 70 km o achi más, nopa tlen más ueyi eliyaya M 6.2 ipan Guatemala ipan 272 km. Ueyi tlalolinilistli mosentlaliaj nechka tlali, ipan nopa zona de contacto tlen placas tectónicas o ipan corteza; nopa placa tectónica tlen tlauel uejkapantik kichijtok tlalolinilistli tlen amo tlauel ueyi.",
      facts: ["12 tlen M 7+ · nochi ipan uejka tlen axpano 50 km", "16 tlen 98 M 6+ ipan 70 km o más", "M 6+ tlen más uejkapan: M 6.2 ipan 272 km (Guatemala)"],
    },
    en: {
      kicker: "07 · Magnitude and depth",
      title: "The big ones are not the deep ones",
      body: "All 12 earthquakes of M 7 or more in the box began less than 50 km down: between 10 and 48 km. None reached 70 km. Only 16 of the 98 earthquakes of M 6 or more occurred at 70 km or deeper, and the largest of them was an M 6.2 in Guatemala at 272 km. Large earthquakes cluster near the surface, at the plate interface or within the crust; the deep slab produces moderate earthquakes.",
      facts: ["12 of M 7+ · all shallower than 50 km", "16 of 98 M 6+ at 70 km or deeper", "Deepest M 6+: M 6.2 at 272 km (Guatemala)"],
    },
    pt: {
      kicker: "07 · Magnitude e profundidade",
      title: "Os grandes não são os profundos",
      body: "Os 12 sismos de M 7 ou mais da área começaram a menos de 50 km: entre 10 e 48 km. Nenhum chegou a 70 km. Apenas 16 dos 98 sismos de M 6 ou mais ocorreram a 70 km ou mais, e o maior deles foi um M 6.2 na Guatemala, a 272 km. Os sismos grandes se concentram perto da superfície, na interface entre placas ou dentro da crosta; a laje profunda produz sismos moderados.",
      facts: ["12 de M 7+ · todos a menos de 50 km", "16 de 98 M 6+ a 70 km ou mais", "M 6+ mais profundo: M 6.2 a 272 km (Guatemala)"],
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
    nhe: {
      kicker: "08 · 2025",
      title: "Se xiuitl tlen panotok, mojmostla",
      body: "Ipan 2025, nopa catálogo ki ijkuilok 99 tlalolinilistli M 4.5+: 75 mochijkej ipan 70 km uan 24 tlen 70 uan 300 km. Nopa tlen más ueyi eliyaya se M 6.2 nechka Aquila, Michoacán, ipan 12 de enero, ipan se 39 km; tlen más uejkapantik eliyaya se M 5.8 ipan Chiapas ipan 5 de mayo, ipan se uejkapantik tlen 261 km, nopa tlalolinilistli tlen más uejkapantik ipan México ipan nochi nopa tonali. Nopa tonali kiixtoma nopa xiuitl mojmostla.",
      facts: ["99 tlalolinilistli ipan 2025", "Major: M 6.2 · Aquila, Michoacán · 39 km", "Más uejka ipan México: M 5.8 · 261 km · 5 may"],
    },
    en: {
      kicker: "08 · 2025",
      title: "A recent year, day by day",
      body: "In 2025 the catalog recorded 99 earthquakes M 4.5+: 75 shallower than 70 km and 24 between 70 and 300 km. The largest was an M 6.2 near Aquila, Michoacán, on January 12, at 39 km; the deepest, an M 5.8 in Chiapas on May 5, at 261 km, the deepest earthquake in Mexico in the whole period. The timeline runs through the year day by day.",
      facts: ["99 earthquakes in 2025", "Largest: M 6.2 · Aquila, Michoacán · 39 km", "Deepest in Mexico: M 5.8 · 261 km · May 5"],
    },
    pt: {
      kicker: "08 · 2025",
      title: "Um ano recente, dia a dia",
      body: "Em 2025, o catálogo registrou 99 sismos M 4.5+: 75 a menos de 70 km e 24 entre 70 e 300 km. O maior foi um M 6.2 perto de Aquila, Michoacán, em 12 de janeiro, a 39 km; o mais profundo, um M 5.8 em Chiapas em 5 de maio, a 261 km, o sismo mais profundo no México em todo o período. A linha do tempo percorre o ano dia a dia.",
      facts: ["99 sismos em 2025", "Maior: M 6.2 · Aquila, Michoacán · 39 km", "Mais profundo no México: M 5.8 · 261 km · 5 mai"],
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
    nhe: {
      kicker: "09 · Mecanismos focales",
      title: "Tlaixpanoli tlen mokuepa, tlaixpanoli tlen normal uan tlaixpanoli tlen transcurrente",
      body: "Nopa 98 tlalolinilistli tlen M 6 o achi más kipiaj se tensor de momento USGS; nopa esfera tlen mecanismo focal, tlen itoka bola de playa, kinextia kenijkatsa mojmoliniyaya nopa falla. Treinta elij inversos (compresión, más tlen nopa costa del Pacífico), 22 elij normales (extensionales; 10 tlen inijuantij ipan 70 km o más, ipan nopa placa tectónica subductora), uan 46 elij strike-slip (19 ipan Golfo de California uan 14 ipan México central). Nopa M 8.2 Tehuantepec (2017) uan nopa M 7.1 Puebla tlalolinilistli eliyayaj normales; nopa uejueyi tlalolinilistli tlen eltok iteno ueyi atl— Michoacán 2022, Pinotepa 2018, Acapulco 2021— elij tlakuepilili. Nopa tonali uan nopa filtro eltok ipan M 6+ para san kinextis ni tlalolinilistli.",
      facts: ["30 fallas geológicas reversas · 22 fallas geológicas normales · 46 fallas geológicas de golpe-slip", "19 mecanismos de fallas de huelga-slip en el Golfo de California", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: reverse"],
    },
    en: {
      kicker: "09 · Focal mechanisms",
      title: "Reverse, normal and strike-slip",
      body: "All 98 earthquakes of M 6 or more have a USGS moment tensor; the beach ball shows how the fault moved. 30 are reverse (compression, mainly along the Pacific coast), 22 normal (extension; 10 of them at 70 km or deeper, inside the slab) and 46 strike-slip (19 in the Gulf of California and 14 in the center). The M 8.2 Tehuantepec (2017) and M 7.1 Puebla were normal; the large coastal ones —Michoacán 2022, Pinotepa 2018, Acapulco 2021— are reverse. The timeline and filter stay at M 6+ to show only these earthquakes.",
      facts: ["30 reverse · 22 normal · 46 strike-slip", "19 strike-slip in the Gulf of California", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: reverse"],
    },
    pt: {
      kicker: "09 · Mecanismos focais",
      title: "Inversos, normais e transcorrentes",
      body: "Os 98 sismos de M 6 ou mais têm tensor de momento do USGS; a bola de praia mostra como a falha se moveu. 30 são inversos (compressão, sobretudo na costa do Pacífico), 22 normais (extensão; 10 deles a 70 km ou mais, dentro da laje) e 46 transcorrentes (falhas direcionais; 19 no Golfo da Califórnia e 14 no centro). O M 8.2 de Tehuantepec (2017) e o M 7.1 de Puebla foram normais; os grandes da costa —Michoacán 2022, Pinotepa 2018, Acapulco 2021— são inversos. A linha do tempo e o filtro ficam em M 6+ para ver apenas esses sismos.",
      facts: ["30 inversos · 22 normais · 46 transcorrentes", "19 transcorrentes no Golfo da Califórnia", "M 8.2 Tehuantepec: normal · M 7.6 Michoacán: inverso"],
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
    nhe: {
      kicker: "10 · Ruptura finita",
      title: "Keja nopa Tehuantepec falla ipan 99 segundos",
      body: "Ipan 8 de septiembre de 2017, nopa tlalolinilistli M 8.2 Tehuantepec ki tlajkoxelo se falla tlen nechka tlauaki (314°, dip 81°) 240 km iuejkaka ika 79 km ipatlajka, tlatlajko 13 uan 91 km tlatsintla tlali. Nopa USGS modelo ruptura finita kixeloa nopa falla ipan 192 segmentos: sejse segmento tlaui kemaj peua mojmolinijtok (tlen 2 uan 92 segundos), uan nopa color kinextia keski mojmolinijtok, tlen kostik hasta chichiltik hasta 17.3 m. Nopa tlali tlapojtok para kinextis nopa falla uan nopa tlali tlen eltok iteno ueyi atl; nopa tonali kinextia septiembre 2017 ika eyi M 6+ tlalolinilistli: nopa M 8.2 uan M 6.1 Ixtepec tlalolinilistli nikan, uan nopa M 7.1 Puebla ipan noroeste. Xijtsonpechili para tijchiuas nopa animación.",
      facts: ["192 tlajko · 240 × 79 km", "Ueyi tlajko tlajko falla: 17.3 m", "Uejkaualistli: 98.8 s · t = 2–92 s"],
    },
    en: {
      kicker: "10 · Finite rupture",
      title: "How Tehuantepec broke in 99 seconds",
      body: "On September 8, 2017, the M 8.2 Tehuantepec earthquake ruptured a strip 240 km long by 79 km wide, almost vertical (strike 314°, dip 81°), between 13 and 91 km deep. The USGS finite-fault model divides the fault into 192 patches: each lights up when it starts to slip (between 2 and 92 s) and the color shows slip, from yellow to red up to 17.3 m. Land is turned off to show the fault and the coast; the timeline shows September 2017 with its three M 6+ earthquakes: the M 8.2 and the M 6.1 Ixtepec in frame, and the M 7.1 Puebla to the northwest, outside it. Press “Animate” to replay the rupture.",
      facts: ["192 patches · 240 × 79 km", "Maximum slip: 17.3 m", "Duration: 98.8 s · t = 2–92 s"],
    },
    pt: {
      kicker: "10 · Ruptura finita",
      title: "Como Tehuantepec se rompeu em 99 segundos",
      body: "Em 8 de setembro de 2017, o M 8.2 de Tehuantepec rompeu uma faixa de 240 km de comprimento por 79 km de largura, quase vertical (rumo 314°, inclinação 81°), entre 13 e 91 km de profundidade. O modelo de ruptura finita do USGS divide a falha em 192 trechos: cada um se ilumina quando começa a deslizar (entre 2 e 92 s), e a cor indica o deslizamento, do amarelo ao vermelho, até 17,3 m. A camada «Terra» está desligada para mostrar a falha e a costa; a linha do tempo mostra setembro de 2017 com seus três sismos M 6+: o M 8.2 e o M 6.1 de Ixtepec no enquadramento, e o M 7.1 de Puebla a noroeste, fora dele. Toque em «Animar» para repetir a ruptura.",
      facts: ["192 trechos · 240 × 79 km", "Deslizamento máximo: 17,3 m", "Duração: 98,8 s · t = 2–92 s"],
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
    nhe: {
      kicker: "Tlauel ipati · 19 de septiembre de 1985",
      title: "Nopa tlalolinilistli eltoya uejka; nopa tlaijiyouilistli eltoya ipan nopa ueyi altepetl.",
      body: "Ipan 19 de septiembre de 1985, ipan 13:17 UTC (07:17 hora local), se tlalolinilistli M 8.0 ki tsontekontlalik nopa frontera tlen eltok tlatlajko tlen Cocos uan placas norteamericanas tlen eltok iteno Michoacán, 27.9 km tlatsintla tlali. Nopa epicentro eltoya kanaj 384 km ipan se linea recta tlen Ciudad de México, pero nopa capital kichijchijkej ipan uejkajkia lago: nopa tlali tlen xoxouik uan xoxouik kiueyichijki nopa olas tlen tlalolinilistli, uan miak tlen tlaijiyouilistli panok nopaya. Ipan nopa youali 20 de septiembre (21 de septiembre UTC), se tlalolinilistli tlen M 7.6 ipan sanse región. Nopa lista tlen tonali kinextia nopa achtoui metstli (18 tlalolinilistli M 4.5+; 33 ipan itlamian 1985), uan nopa puntos kiixnextia nopa epicentro ika nopa capital.",
      facts: ["M 8.0 · 19 de septiembre de 1985 · 27.9 km · falla geológica inversa", "384 km tlen kampa pejki nopa tlalolinilistli (epicentro) hasta altepetl México", "Replica: M 7.6 · 21 Sep 1985 UTC"],
    },
    en: {
      kicker: "Special · Sep 19, 1985",
      title: "The epicenter far away, the disaster in the capital",
      body: "On September 19, 1985, at 13:17 UTC (07:17 local time), an M 8.0 ruptured the interface between the Cocos and North American plates off the coast of Michoacán, at 27.9 km depth. The epicenter was about 384 km in a straight line from Mexico City, but the capital was built on ancient lake beds: soft soils amplified the waves and most of the damage concentrated there. On the night of September 20 (September 21 UTC) an M 7.6 shook the same region. The timeline runs through the first month (18 earthquakes M 4.5+; 33 by the end of 1985) and the dashed line joins the epicenter to the capital.",
      facts: ["M 8.0 · Sep 19, 1985 · 27.9 km · reverse fault", "384 km from the epicenter to Mexico City", "Aftershock: M 7.6 · Sep 21, 1985 UTC"],
    },
    pt: {
      kicker: "Especial · 19 set 1985",
      title: "O epicentro longe, o desastre na capital",
      body: "Em 19 de setembro de 1985, às 13:17 UTC (07:17 hora local), um M 8.0 rompeu a interface entre as placas de Cocos e Norte-Americana diante da costa de Michoacán, a 27,9 km de profundidade. O epicentro ficava a cerca de 384 km em linha reta da Cidade do México, mas a capital foi construída sobre antigos lagos: os solos moles amplificaram as ondas e ali se concentrou grande parte dos danos. Na noite de 20 de setembro (21 de setembro UTC), um M 7.6 sacudiu a mesma região. A linha do tempo percorre o primeiro mês (18 sismos M 4.5+; 33 até o fim de 1985), e a linha pontilhada liga o epicentro à capital.",
      facts: ["M 8.0 · 19 set 1985 · 27,9 km · falha inversa", "384 km do epicentro à Cidade do México", "Réplica: M 7.6 · 21 set 1985 UTC"],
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
    nhe: {
      kicker: "12 · Coincidencias",
      title: "Eyi uelta ipan 19 de septiembre",
      body: "Ipan 19 de septiembre de 1985, se M 8.0 tlalolinilistli ipan Michoacán; ipan 19 de septiembre de 2017, se M 7.1 ki chijki nechka Puebla; uan ipan 19 de septiembre de 2022, se M 7.6 ki tlatsotsonki Michoacán. Nochi eyi panok ipan sanse tonali (ipan 2017 uan 2022, nechka sanse hora tlen nopa altepetl). Nopa 2000–2025 catálogo ki ijkuilok 12 M 7+ tlalolinilistli, ome tlen nopa tlalolinilistli panok ipan 19 de septiembre; Ipan 8 de septiembre nojkia onka ome tlalolinilistli M 7+ (2017 uan 2021). Tijmopantijke? Kema: ax onka se tlamantli tlen ki paleuia tlalolinilistli ika nopa calendario. Tlaj nopa tonali mosentlalijtok achtoui, nopa probabilidad tlen ome tlen nopa 12 M 7+ tlalolinilistli tlen panos ipan se tonali eli kanaj 1 ipan 2,000. Pero ika 12 tonali tlen mosemantokej ipan nochi xiuitl, nopa probabilidad tlen se pareja tlen moxeloa se tonali eltok kanaj 17%, kej ipan nopa kuesoli tlen tonali kema tlakatki. Ipan 19 de septiembre nojkia eli nopa tonali kema mochiuas nopa tlamachtili tlen tlalolinilistli tlen tlali, yeka nopa tlamantli tlen panok tlauel amo ouij tikilnamikisej. Ipan 19 de septiembre ax eli nopa tonali tlen más onka tlalolinilistli ipan nopa catálogo: kipia 19; Ipan 8 de septiembre kipia 73.",
      facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 tlen nopa 12 M 7+ tlen eltok ipan nopa catálogo, ipan 19 de septiembre", "≈ 1 ipan 2,000 por fecha fijada · ≈ 17% se keski par"],
    },
    en: {
      kicker: "12 · Coincidences",
      title: "Three times on September 19",
      body: "On September 19, 1985 an M 8.0 struck Michoacán; on September 19, 2017, an M 7.1 near Puebla; and on September 19, 2022, an M 7.6 in Michoacán. All three fell on the same calendar day (in 2017 and 2022, almost at the same local time). In the 2000–2025 catalog there are 12 M 7+ earthquakes and two fell on a September 19; September 8 also has two (2017 and 2021). Coincidence? Yes: there is no physical mechanism tying earthquakes to the calendar. If the date is fixed in advance, two of the 12 M 7+ falling on a given day is ≈ 1 in 2,000; but with 12 dates spread through the year, the probability that some pair shares a day is ≈ 17%, like the birthday problem. September 19 is also the date of the national drill, which is why the coincidences are remembered more. September 19 is not the date with the most earthquakes in the catalog: it has 19; September 8 has 73.",
      facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 of the 12 M 7+ in the catalog, on a Sep 19", "≈ 1 in 2,000 for a fixed date · ≈ 17% for any pair"],
    },
    pt: {
      kicker: "12 · Coincidências",
      title: "Três vezes em 19 de setembro",
      body: "Em 19 de setembro de 1985, um M 8.0 atingiu Michoacán; em 19 de setembro de 2017, um M 7.1 perto de Puebla; e, em 19 de setembro de 2022, um M 7.6 em Michoacán. Os três ocorreram no mesmo dia do calendário (em 2017 e 2022, quase no mesmo horário local). No catálogo 2000–2025 há 12 sismos M 7+, e dois ocorreram em 19 de setembro; 8 de setembro também tem dois (2017 e 2021). Coincidência? Sim: não há mecanismo físico que prenda os sismos ao calendário. Se a data for definida de antemão, a chance de dois dos 12 M 7+ caírem em um dia específico é ≈ 1 em 2.000; mas, com 12 datas distribuídas ao longo do ano, a probabilidade de algum par compartilhar o dia é ≈ 17%, como no problema do aniversário. O 19 de setembro também é a data do simulado nacional, e por isso as coincidências são mais lembradas. O 19 de setembro não é a data com mais sismos do catálogo: tem 19; 8 de setembro tem 73.",
      facts: ["1985 M 8.0 · 2017 M 7.1 · 2022 M 7.6", "2 dos 12 M 7+ do catálogo, em 19 set", "≈ 1 em 2.000 por data fixa · ≈ 17% algum par"],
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
    nhe: {
      kicker: "13 · Nopa catálogo ipan tonali",
      title: "Veintiséis xiuitl ipan se lista tlen tonali",
      body: "Nopa catálogo kisentilia 3,015 M 4.5+ tlalolinilistli tlen 2000 uan 2025: se promedio tlen 116 ipan se xiuitl. Miak xiuitl kipiaj tlatlajko 80 uan 130 tlalolinilistli, pero sekinok xiuitl kipiaj miak más: 2017 kipixki 282 (9.4% tlen nochi) pampa nopa tlalolinilistli tlen Tehuantepec uan Puebla uan tlen panok teipa; 2012 kipixki 189 uan 2007 kipixki 149. Nopa xiuitl tlen amo tlauel tlalolinki eliyaya 2003, ika 61. Nopa animación pano ipan nopa 26 xiuitl sejse metstli; xijtsonpechili \"Play\" para sampa tikitas.",
      facts: ["3,015 tlalolinilistli · 116 ipan se xiuitl ipan tlajko", "2017: 282 tlalolinilistli (9.4%)", "Nopa tlen más pilsiltsi: 61 ipan 2003 · tlen más ueyi: 282 ipan 2017"],
    },
    en: {
      kicker: "13 · The catalog over time",
      title: "Twenty-six years on a timeline",
      body: "The catalog gathers 3,015 earthquakes M 4.5+ between 2000 and 2025: an average of 116 per year. Most years hover between 80 and 130, but some spike: 2017 had 282 (9.4% of the total) because of the Tehuantepec and Puebla earthquakes and their aftershocks; 2012 reached 189 and 2007 reached 149. The quietest year was 2003, with 61. The animation runs through the 26 years month by month; press “Play” to watch it again.",
      facts: ["3,015 earthquakes · 116 per year on average", "2017: 282 earthquakes (9.4%)", "Minimum: 61 in 2003 · maximum: 282 in 2017"],
    },
    pt: {
      kicker: "13 · O catálogo no tempo",
      title: "Vinte e seis anos em uma linha do tempo",
      body: "O catálogo reúne 3.015 sismos M 4.5+ entre 2000 e 2025: média de 116 por ano. A maioria dos anos fica em torno de 80 a 130, mas alguns disparam: 2017 teve 282 (9,4% do total) por causa dos sismos de Tehuantepec e Puebla e suas réplicas; 2012 chegou a 189 e 2007 a 149. O ano mais tranquilo foi 2003, com 61. A animação percorre os 26 anos mês a mês; toque em «Reproduzir» para ver de novo.",
      facts: ["3.015 sismos · média de 116 por ano", "2017: 282 sismos (9,4%)", "Mínimo: 61 em 2003 · máximo: 282 em 2017"],
    },
  },
];
