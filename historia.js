// ============================================================
// ROTTEN EMPIRE — Fase 4 · historia.js
// Narrativa y RPG: facciones, NPCs, diálogos, misiones,
// recuerdos y estructura de 5 actos.
// Data pura: sin imports del motor, para testing en Node.
// ============================================================

// ---------------- FACCIONES Y REPUTACIÓN ----------------
export const FACTIONS = {
  pueblo:      { id:'pueblo',      name:'El Pueblo',            color:'#e8c66a', startRep: 0   },
  consejo:     { id:'consejo',     name:'El Consejo Real',      color:'#8a3a3a', startRep: -100 },
  refugiados:  { id:'refugiados',  name:'Los Refugiados',       color:'#6aa8e8', startRep: 0   },
  mercaderes:  { id:'mercaderes',  name:'Gremio de Mercaderes', color:'#c0a050', startRep: 10  },
  reinado:     { id:'reinado',     name:'La Corona',            color:'#ffd700', startRep: 50  },
};

export const REP_TIERS = [
  { min:-100, id:'enemigo',    name:'Enemigo',    modPrice: 2.0,  modDialogue: -2 },
  { min:-50,  id:'sospechoso', name:'Sospechoso', modPrice: 1.5,  modDialogue: -1 },
  { min:-10,  id:'neutral',    name:'Neutral',    modPrice: 1.0,  modDialogue: 0  },
  { min: 20,  id:'amigo',      name:'Amigo',      modPrice: 0.85, modDialogue: 1  },
  { min: 60,  id:'aliado',     name:'Aliado',     modPrice: 0.7,  modDialogue: 2  },
  { min: 90,  id:'heroe',      name:'Héroe',      modPrice: 0.5,  modDialogue: 3  },
];

// ---------------- NPCs ----------------
// portrait: icon (retrato procedural: círculo con el icono; sin assets externos)
// regions: biomas donde aparece (o '*' para cualquiera, con pesos de rareza)
export const NPCS = {
  // ---- ACTO I ----
  anciano: {
    id:'anciano', name:'El Anciano del Bosque',
    icon:'🧙', color:'#a8a8c8', size:[14,20],
    behavior:'idle', regions:['reino_natal','bosque'],
    dialogueRoot:'anciano_root', altRoots:['anciano_after_quest','anciano_hub'],
    isMerchant:false, essential:true,   // essential = no muere, no desaparece
  },
  anciana_conejos: {
    id:'anciana_conejos', name:'La Anciana de los Conejos',
    icon:'👵', color:'#c8a8a8', size:[14,18],
    behavior:'wander', regions:['bosque'],
    dialogueRoot:'anciana_root',
    isMerchant:false,
  },
  // ---- ACTO II ----
  marin: {
    id:'marin', name:'Marin, la Refugiada',
    icon:'👩', color:'#e86a8a', size:[12,16],
    behavior:'follow', regions:['bosque','ciudad_pobre'],
    dialogueRoot:'marin_root', altRoots:['marin_hub'],
    essential:true,
  },
  tobias: {
    id:'tobias', name:'Tobias el Soplón',
    icon:'🕵️', color:'#6a7a5a', size:[14,18],
    behavior:'idle', regions:['ciudad_pobre'],
    dialogueRoot:'tobias_root', altRoots:['tobias_hub'],
    isMerchant:true,
    shop:{ items:['food:berry','food:bread','tile:13'], prices:{ 'food:berry':5, 'food:bread':8, 'tile:13':3 } },
  },
  mercader_viajero: {
    id:'mercader_viajero', name:'Mercader Viajero',
    icon:'🧳', color:'#c0a050', size:[16,20],
    behavior:'wander', regions:['*'],
    dialogueRoot:'mercader_root', altRoots:['mercader_hub'],
    isMerchant:true,
    shop:{ items:['food:mushroom','food:bread','tool:iron_pick','tool:iron_sword','armor:iron_vest'],
           prices:{ 'food:mushroom':14, 'food:bread':8, 'tool:iron_pick':60, 'tool:iron_sword':75, 'armor:iron_vest':70 } },
  },
  minero_perdido: {
    id:'minero_perdido', name:'Borin, el Minero Perdido',
    icon:'👷', color:'#8a7a5a', size:[14,18],
    behavior:'idle', regions:['montana'],
    dialogueRoot:'minero_root', altRoots:['minero_hub'],
    isMerchant:false,
  },
  // ---- ACTO III ----
  lord_verr: {
    id:'lord_verr', name:'Lord Verr, Consejero de Hierro',
    icon:'🎩', color:'#8a3a3a', size:[16,22],
    behavior:'idle', regions:['ciudad_rica'],
    dialogueRoot:'verr_root', altRoots:['verr_hub'],
    essential:true, antagonist:true,
  },
  lady_sorya: {
    id:'lady_sorya', name:'Lady Sorya, la Voz del Consejo',
    icon:'👑', color:'#a86ac8', size:[14,20],
    behavior:'idle', regions:['ciudad_rica'],
    dialogueRoot:'sorya_root', altRoots:['sorya_hub'],
    essential:true,
  },
  jardinero: {
    id:'jardinero', name:'Fenn, el Jardinero del Distrito',
    icon:'🧑‍🌾', color:'#6a9a5a', size:[14,18],
    behavior:'wander', regions:['ciudad_rica'],
    dialogueRoot:'jardinero_root', altRoots:['jardinero_hub'],
    isMerchant:false,
  },
  // ---- ACTO IV ----
  herrero_legendario: {
    id:'herrero_legendario', name:'Brak, el Herrero de las Ruinas',
    icon:'🔨', color:'#6a4a3a', size:[18,22],
    behavior:'idle', regions:['montana','reino_castillo'],
    dialogueRoot:'herrero_root', altRoots:['herrero_hub'],
    isMerchant:true,
    shop:{ items:['mat:arrow','tool:steel_pick','armor:iron_vest'],
           prices:{ 'mat:arrow':2, 'tool:steel_pick':160, 'armor:iron_vest':70 } },
  },
  // ---- ACTO V / solo en memoria ----
  espiritu_rey: {
    id:'espiritu_rey', name:'Espíritu de tu Padre',
    icon:'👻', color:'#ffd700', size:[16,22],
    behavior:'float', regions:['*'], onlyInMemory:true,
    dialogueRoot:'rey_root',
  },
};

// ---------------- DIÁLOGOS ----------------
// Formato de nodo:
// { id, speaker, text, condition?, effects?, options?:[{text,next,condition?,effects?}], next?, end? }
// condition: { flags:{k:v | {not}}, level:{min}, items:{key:{min}}, quests:{id:'active'|'completed'}, rep:{fac:{min|max}} }
// effects: { setFlags, addRep, giveQuest, giveItem:{key,qty}, giveXp, playMemory, openShop, takeItem }
export const DIALOGUES = {

  // ============ ANCIANO (Acto I) ============
  anciano_root: {
    id:'anciano_root', speaker:'anciano',
    text:'Espera, niño... esos ojos. He visto esos ojos antes. Tú eres el heredero de Valen.',
    condition:{ flags:{ met_anciano:{ not:true } } },
    effects:{ setFlags:{ met_anciano:true } },
    options:[
      { text:'¿Cómo sabe quién soy?', next:'anciano_02' },
      { text:'No soy nadie.', next:'anciano_02b' },
      { text:'(Guardar silencio)', next:'anciano_02c' },
    ],
  },
  anciano_02: {
    id:'anciano_02', speaker:'anciano',
    text:'Porque tu padre me salvó la vida una vez. Y porque el Consejo ha mentido al pueblo durante tres lunas.',
    next:'anciano_03',
  },
  anciano_02b: {
    id:'anciano_02b', speaker:'anciano',
    text:'Los que no son nadie no huelen a ceniza real. Y tú hueles a palacio quemado.',
    next:'anciano_03',
  },
  anciano_02c: {
    id:'anciano_02c', speaker:'anciano',
    text:'El silencio también es una respuesta. Tu padre también callaba cuando tenía razón.',
    next:'anciano_03',
  },
  anciano_03: {
    id:'anciano_03', speaker:'anciano',
    text:'Te han desterrado como traidor, ¿verdad? No me lo digas. Lo sé. Los del Consejo necesitaban un culpable pequeño.',
    effects:{ setFlags:{ anciano_confia:true } },
    options:[
      { text:'¿Por qué me culparían a mí?', next:'anciano_04' },
      { text:'Quiero venganza.', next:'anciano_04b' },
      { text:'Quiero recuperar mi reino.', next:'anciano_04c' },
    ],
  },
  anciano_04: {
    id:'anciano_04', speaker:'anciano',
    text:'Esa es la pregunta correcta. Y la respuesta no está aquí. Está en los archivos del Consejo, en la Ciudad Dorada. Pero antes, sobrevive.',
    effects:{ giveQuest:'q_main_01_exilio' },
    next:'anciano_05',
  },
  anciano_04b: {
    id:'anciano_04b', speaker:'anciano',
    text:'La venganza sin verdad es solo otra muerte. Primero aprende quién te traicionó. Después decide si merece tu espada.',
    effects:{ giveQuest:'q_main_01_exilio', setFlags:{ motivacion_venganza:true } },
    next:'anciano_05',
  },
  anciano_04c: {
    id:'anciano_04c', speaker:'anciano',
    text:'Recuperar un trono es más difícil que vengar una muerte. Necesitarás aliados, no solo una espada.',
    effects:{ giveQuest:'q_main_01_exilio', setFlags:{ motivacion_reino:true } },
    next:'anciano_05',
  },
  anciano_05: {
    id:'anciano_05', speaker:'anciano',
    text:'Empieza por el bosque. Corta madera, craftea herramientas. Cuando tengas lo básico, vuelve. Tengo algo que darte.',
    effects:{ giveItem:{ key:'food:bread', qty:2 }, giveXp:15 },
    end:true,
  },

  // Anciano: misión del hacha completada → carta
  anciano_after_quest: {
    id:'anciano_after_quest', speaker:'anciano',
    text:'¿Ya tienes tus herramientas? Bien. El bosque guarda algo que el Consejo no encontró: una carta. Búscala en las ruinas de tu palacio.',
    condition:{ flags:{ met_anciano:true, q1_completa:true } },
    effects:{ setFlags:{ anciano_dio_carta:true }, giveQuest:'q_main_02_carta' },
    options:[
      { text:'¿Qué carta?', next:'anciano_carta_02' },
      { text:'¿Qué contiene?', next:'anciano_carta_03' },
    ],
  },
  anciano_carta_02: {
    id:'anciano_carta_02', speaker:'anciano',
    text:'Una misiva del Rey al Consejo. Nunca salió del reino. Está rota en tres. Solo encontrarás una parte en las ruinas, pero te dará la primera pista.',
    end:true,
  },
  anciano_carta_03: {
    id:'anciano_carta_03', speaker:'anciano',
    text:'Si lo supiera, no estaría aquí. Solo sé que tu padre murió por lo que escribió.',
    end:true,
  },

  // Anciano: hub de repetición (sin nada nuevo)
  anciano_hub: {
    id:'anciano_hub', speaker:'anciano',
    text:'El bosque te enseña lo que el palacio no quiso: paciencia, y a quién temer.',
    options:[
      { text:'¿Qué sabes del Consejo?', next:'anciano_hub_2' },
      { text:'Hasta luego.', end:true },
    ],
  },
  anciano_hub_2: {
    id:'anciano_hub_2', speaker:'anciano',
    text:'Tres nombres: Verr, Sorya y el Canciller. Recuérdalos. Uno de ellos firmó tu destierro.',
    end:true,
  },

  // ============ ANCIANA DE LOS CONEJOS (secundaria Acto I) ============
  anciana_root: {
    id:'anciana_root', speaker:'anciana_conejos',
    text:'¡Ay, joven! Los conejos del bosque están nerviosos. Acarícialos, que traen suerte. Cinco, al menos. Te lo ruego.',
    condition:{ flags:{ met_anciana:{ not:true } } },
    effects:{ setFlags:{ met_anciana:true }, giveQuest:'q_side_01_conejos' },
    options:[
      { text:'Lo haré.', next:'anciana_02' },
      { text:'¿Y qué gano yo?', next:'anciana_02b' },
    ],
  },
  anciana_02: {
    id:'anciana_02', speaker:'anciana_conejos',
    text:'Bendiciones, pan recién hecho y mi eterna gratitud. La suerte del bosque es real, créeme.',
    end:true,
  },
  anciana_02b: {
    id:'anciana_02b', speaker:'anciana_conejos',
    text:'¡Ja! Pan, cariño y que el pueblo hable bien de ti. En este reino caído, eso vale más que el oro.',
    end:true,
  },
  anciana_hub: {
    id:'anciana_hub', speaker:'anciana_conejos',
    text:'Los conejos saben lo que huelen. Si te dejan tocarlos, es que tu alma aún está entera.',
    end:true,
  },

  // ============ MARIN (Acto II) ============
  marin_root: {
    id:'marin_root', speaker:'marin',
    text:'¿Eres nuevo? No te había visto. Casi nadie viene al campamento de refugiados si no es por hambre.',
    condition:{ flags:{ conoce_marin:{ not:true } } },
    effects:{ setFlags:{ conoce_marin:true } },
    options:[
      { text:'¿Y tú quién eres?', next:'marin_02' },
      { text:'Solo busco refugio.', next:'marin_02b' },
    ],
  },
  marin_02: {
    id:'marin_02', speaker:'marin',
    text:'Marin. Mi familia tenía una panadería en Valen. Antes de... antes del monstruo.',
    next:'marin_03',
  },
  marin_02b: {
    id:'marin_02b', speaker:'marin',
    text:'Aquí todos buscamos refugio. Soy Marin. Y tú no eres un refugiado cualquiera, ¿verdad?',
    next:'marin_03',
  },
  marin_03: {
    id:'marin_03', speaker:'marin',
    text:'Escucha. Los del Consejo no están en la Ciudad Dorada por casualidad. Están escondiendo algo. Y yo tengo una forma de entrar.',
    effects:{ giveQuest:'q_main_03_red' },
    options:[
      { text:'¿Qué forma?', next:'marin_04' },
      { text:'¿Por qué me ayudas?', next:'marin_04b' },
    ],
  },
  marin_04: {
    id:'marin_04', speaker:'marin',
    text:'Un pase. Lo robé de un mensajero. Sirve para el mercado, no para el palacio. Pero es un inicio.',
    effects:{ giveItem:{ key:'mat:pase_mercado', qty:1 } },
    end:true,
  },
  marin_04b: {
    id:'marin_04b', speaker:'marin',
    text:'Porque mi padre murió en la invasión. Y porque el Consejo no me mira como a una amenaza. Tú sí puedes serlo.',
    effects:{ giveItem:{ key:'mat:pase_mercado', qty:1 }, addRep:{ refugiados:10 } },
    end:true,
  },
  marin_hub: {
    id:'marin_hub', speaker:'marin',
    text:'El pan de mi padre olía a hogar. Algún día volveré a hornearlo. Cuando el Consejo pague por lo que hizo.',
    end:true,
  },

  // ============ TOBIAS (Acto II, mercader/espía) ============
  tobias_root: {
    id:'tobias_root', speaker:'tobias',
    text:'Mercancía fresca. Pociones, pan, información. Todo tiene un precio.',
    condition:{ flags:{ conoce_tobias:{ not:true } } },
    effects:{ setFlags:{ conoce_tobias:true } },
    options:[
      { text:'¿Información?', next:'tobias_02' },
      { text:'Solo quiero comprar.', next:'tobias_shop' },
      { text:'No tengo monedas.', next:'tobias_03' },
    ],
  },
  tobias_02: {
    id:'tobias_02', speaker:'tobias',
    text:'Diez monedas por dato. Veinte si es peligroso. Cincuenta si es sobre el Consejo. ¿Qué buscas?',
    options:[
      { text:'¿Por qué culparon al príncipe? (10 🪙)', next:'tobias_rumor',
        condition:{ items:{ 'mat:moneda_info':{ min:0 } }, rep:{ pueblo:{ min:0 } } },
        effects:{ takeItem:{ key:'cur:coins', qty:10 }, giveItem:{ key:'mat:rumor_carta', qty:1 }, giveXp:30 } },
      { text:'Nada por ahora.', end:true },
    ],
  },
  tobias_rumor: {
    id:'tobias_rumor', speaker:'tobias',
    text:'Un edicto real, dicen. Pero el sello... el sello no era del Rey. Era del Consejo. Piénsalo, principito.',
    effects:{ setFlags:{ sabe_del_sello:true } },
    end:true,
  },
  tobias_03: {
    id:'tobias_03', speaker:'tobias',
    text:'Sin monedas no hay rumor. Vuelve cuando tengas algo que valga la pena. Un dato interesante, por ejemplo.',
    end:true,
  },
  tobias_shop: {
    id:'tobias_shop', speaker:'tobias',
    text:'Mira con calma. Todo lo que ves está a buen precio.',
    openShop:'tobias',
    end:true,
  },
  tobias_hub: {
    id:'tobias_hub', speaker:'tobias',
    text:'Tengo pan, pociones y oídos en cada esquina. Elige.',
    options:[
      { text:'Ver mercancía.', next:'tobias_shop' },
      { text:'Adiós.', end:true },
    ],
  },

  // ============ MINERO PERDIDO (secundaria Acto II) ============
  minero_root: {
    id:'minero_root', speaker:'minero_perdido',
    text:'¡Un alma viviente! Llevo días sin bajar de esta montaña. Se me acabó el hierro y el valor.',
    condition:{ flags:{ met_minero:{ not:true } } },
    effects:{ setFlags:{ met_minero:true }, giveQuest:'q_side_02_minero' },
    options:[
      { text:'Te traeré hierro.', next:'minero_02' },
      { text:'¿Qué haces aquí arriba?', next:'minero_02b' },
    ],
  },
  minero_02: {
    id:'minero_02', speaker:'minero_perdido',
    text:'¡Diez menas! Con eso termino mi escalerilla y bajo de una vez. Te pagaré con lo único bueno que me queda: mi pico de hierro.',
    end:true,
  },
  minero_02b: {
    id:'minero_02b', speaker:'minero_perdido',
    text:'Buscaba gemas para el Consejo. Dije que no, y me dejaron aquí. El Consejo no acepta un "no".',
    next:'minero_02',
  },
  minero_hub: {
    id:'minero_hub', speaker:'minero_perdido',
    text:'Diez menas de hierro y esta montaña se acaba para mí.',
    end:true,
  },

  // ============ MERCADER VIAjero ============
  mercader_root: {
    id:'mercader_root', speaker:'mercader_viajero',
    text:'¡Buenas! No pise esta tierra un mercader loco... ¡pero aquí estoy! ¿Ves algo que te guste?',
    condition:{ flags:{ met_mercader:{ not:true } } },
    effects:{ setFlags:{ met_mercader:true }, addRep:{ mercaderes:5 } },
    next:'mercader_shop',
  },
  mercader_shop: {
    id:'mercader_shop', speaker:'mercader_viajero',
    text:'Herramientas de hierro, comida caliente y precios de amigo. Bueno, de conocido.',
    openShop:'mercader_viajero',
    end:true,
  },
  mercader_hub: {
    id:'mercader_hub', speaker:'mercader_viajero',
    text:'¡Otra vez tú! Los clientes habituales tienen descuento. Y los que me caen bien, más.',
    next:'mercader_shop',
  },

  // ============ JARDINERO (secundaria Acto III) ============
  jardinero_root: {
    id:'jardinero_root', speaker:'jardinero',
    text:'Pssst. Cuidado con las rosas. Y con los guardias. Yo solo quiero mi flor de vuelta.',
    condition:{ flags:{ met_jardinero:{ not:true } } },
    effects:{ setFlags:{ met_jardinero:true }, giveQuest:'q_side_04_ciudad_rica' },
    options:[
      { text:'¿Qué flor?', next:'jardinero_02' },
      { text:'No tengo tiempo.', end:true },
    ],
  },
  jardinero_02: {
    id:'jardinero_02', speaker:'jardinero',
    text:'La flor de los dioses verdes. Solo crece en lo profundo de la jungla. Los señores la usaban para sus filtros. Yo solo quiero plantarla.',
    end:true,
  },
  jardinero_hub: {
    id:'jardinero_hub', speaker:'jardinero',
    text:'La jungla, la jungla... la flor de los dioses verdes. Y no te olvides: de noche, discretos.',
    end:true,
  },

  // ============ LORD VERR (Acto III) ============
  verr_root: {
    id:'verr_root', speaker:'lord_verr',
    text:'Un niño harapiento en mi distrito. ¿Perdido? ¿O acaso...? No. Imposible. El traidor fue desterrado.',
    condition:{ flags:{ infiltrado_ciudad_rica:{ not:true } } },
    effects:{ setFlags:{ verr_reconoce:true, infiltrado_ciudad_rica:true } },
    options:[
      { text:'¿Traidor? ¿A quién llamas traidor?', next:'verr_02' },
      { text:'(Mostrar la carta del Rey)', next:'verr_carta',
        condition:{ items:{ 'mat:carta_real':{ min:1 } } } },
    ],
  },
  verr_02: {
    id:'verr_02', speaker:'lord_verr',
    text:'A tu padre. Un rey débil que vendía el reino a extranjeros. Gracias a nosotros, Valen sigue en pie.',
    next:'verr_03',
  },
  verr_03: {
    id:'verr_03', speaker:'lord_verr',
    text:'Guarda silencio o te haré colgar como a tu padre. ¡Guardias!',
    effects:{ setFlags:{ verr_hostil:true }, addRep:{ consejo:-50 } },
    end:true,
  },
  verr_carta: {
    id:'verr_carta', speaker:'lord_verr',
    text:'...¿Dónde...? Esa carta no debería existir. ¿Quién te la dio? ¡No importa! ¡Guardias!',
    effects:{ setFlags:{ verr_expuesto:true, verdad_revelada:true },
              addRep:{ consejo:-100, pueblo:20 },
              giveQuest:'q_main_05_verdad' },
    end:true,
  },
  verr_hub: {
    id:'verr_hub', speaker:'lord_verr',
    text:'Todavía respiras. Disfrútalo mientras dure, huerfano.',
    end:true,
  },

  // ============ LADY SORYA (Acto III) ============
  sorya_root: {
    id:'sorya_root', speaker:'lady_sorya',
    text:'Así que el cachorro del rey muerto aúlla a las puertas del palacio. Habla. Seré más justa contigo de lo que el Consejo lo fue con tu padre.',
    condition:{ flags:{ infiltrado_ciudad_rica:true, verdad_revelada:{ not:true } } },
    effects:{ setFlags:{ conoce_sorya:true }, giveQuest:'q_main_04_infiltracion' },
    options:[
      { text:'El Consejo mató al Rey.', next:'sorya_02' },
      { text:'¿Por qué os escondéis si sois inocentes?', next:'sorya_02b' },
    ],
  },
  sorya_02: {
    id:'sorya_02', speaker:'lady_sorya',
    text:'Cuidado con lo que afirmas, niño. Las acusaciones sin pruebas cuelgan más rápido que los culpables. ¿Tienes pruebas?',
    next:'sorya_03',
  },
  sorya_02b: {
    id:'sorya_02b', speaker:'lady_sorya',
    text:'Nos escondemos de la bestia que ellos no supieron frenar. O eso diremos cuando pregunte. Todo el mundo miente, príncipe.',
    next:'sorya_03',
  },
  sorya_03: {
    id:'sorya_03', speaker:'lady_sorya',
    text:'Busca a Verr. Él es la mano. Yo... yo solo soy la voz. Si traes la carta completa, quizá la voz cambie de bando.',
    effects:{ setFlags:{ sorya_grieta:true } },
    end:true,
  },
  sorya_hub: {
    id:'sorya_hub', speaker:'lady_sorya',
    text:'La carta completa, príncipe. Sin ella, solo soy la voz del Consejo. Con ella... podríamos ser algo más.',
    end:true,
  },

  // ============ FRAMEWORK ACTOS IV-V ============
  herrero_root: {
    id:'herrero_root', speaker:'herrero_legendario',
    text:'Necesitas armas para matar a ese monstruo. Yo puedo dártelas, si me traes los materiales.',
    condition:{ level:{ min:40 } },
    options:[
      { text:'¿Qué materiales?', next:'herrero_02' },
      { text:'(Ver tienda)', next:'herrero_shop' },
    ],
  },
  herrero_02: {
    id:'herrero_02', speaker:'herrero_legendario',
    text:'Una esquirla del monstruo, tres gemas arcanas, y el acero más puro que exista. Forjaré la Espada del Reclamo.',
    effects:{ giveQuest:'q_main_06_armas_legendarias' },
    end:true,
  },
  herrero_shop: {
    id:'herrero_shop', speaker:'herrero_legendario',
    text:'Acero para los valientes. Mira con calma.',
    openShop:'herrero_legendario',
    end:true,
  },
  herrero_hub: {
    id:'herrero_hub', speaker:'herrero_legendario',
    text:'Mi yunque está encendido. Trae materiales o compra acero.',
    options:[
      { text:'Ver mercancía.', next:'herrero_shop' },
      { text:'Adiós.', end:true },
    ],
  },

  // ============ ESPÍRITU DEL REY (solo memoria) ============
  rey_root: {
    id:'rey_root', speaker:'espiritu_rey',
    text:'Hijo. No llores. El trono no se hereda, se gana. Y tú lo vas a ganar.',
    condition:{ flags:{ espiritu_rey_aparece:true } },
    end:true,
  },

  // ============ NARRADOR ============
  narr_inicio: {
    id:'narr_inicio', speaker:'narrador',
    text:'Hace tres lunas, el monstruo legendario cruzó los muros de Valen. Tu padre cayó. El Consejo te señaló. Te desterraron al amanecer, sin ropa, sin armas, sin nombre.',
    end:true,
  },
  narr_exilio: {
    id:'narr_exilio', speaker:'narrador',
    text:'Ahora estás aquí. Solo. Desterrado. Un niño de quince años que el mundo ha decidido olvidar.',
    end:true,
  },
};

// ---------------- MISIONES ----------------
// targets adaptados a los items/keys reales del juego (data.js)
export const QUESTS = {
  // ============ PRINCIPALES ============
  q_main_01_exilio: {
    id:'q_main_01_exilio', type:'main', act:1,
    title:'El Exilio',
    description:'Sobrevive. El Anciano del Bosque te ha dado un primer objetivo.',
    objectives:[
      { id:'o_madera',  type:'collect', target:'tile:4', amount:5, text:'Recoge 5 troncos' },
      { id:'o_crafteo', type:'craft',   target:'tool:wood_pick', text:'Craftea un pico de madera' },
      { id:'o_anciano', type:'talk',    target:'anciano', text:'Vuelve con el Anciano' },
    ],
    rewards:{ xp:50, coins:10, flags:{ q1_completa:true } },
    next:'q_main_02_carta',
  },
  q_main_02_carta: {
    id:'q_main_02_carta', type:'main', act:1,
    title:'La Carta Rota',
    description:'El Anciano dice que hay una carta del Rey en las ruinas del reino natal. Solo una parte.',
    objectives:[
      { id:'o_carta', type:'collect', target:'mat:carta_real', amount:1, text:'Encuentra la carta del Rey en las ruinas' },
    ],
    rewards:{ xp:100, flags:{ acto1_completo:true }, playMemory:'mem_rey_habla' },
    next:'q_main_03_red',
  },
  q_main_03_red: {
    id:'q_main_03_red', type:'main', act:2,
    title:'La Red',
    description:'Marin te ha hablado de un pase para el mercado de la Ciudad Dorada. El Consejo esconde algo allí.',
    objectives:[
      { id:'o_pase',   type:'collect', target:'mat:pase_mercado', amount:1, text:'Consigue el pase de mercado' },
      { id:'o_ciudad', type:'visit',   target:'ciudad_rica',      text:'Llega a la Ciudad Dorada (una región de mármol)' },
      { id:'o_tobias', type:'talk',    target:'tobias',           text:'Habla con Tobias el Soplón' },
    ],
    rewards:{ xp:200, flags:{ acto2_inicio:true }, addRep:{ refugiados:20 } },
    next:'q_main_04_infiltracion',
  },
  q_main_04_infiltracion: {
    id:'q_main_04_infiltracion', type:'main', act:3,
    title:'Infiltración',
    description:'Has entrado en la Ciudad Dorada. Encuentra al Consejo.',
    objectives:[
      { id:'o_sorya', type:'talk', target:'lady_sorya', text:'Habla con Lady Sorya' },
      { id:'o_verr',  type:'talk', target:'lord_verr',  text:'Confronta a Lord Verr' },
    ],
    rewards:{ xp:300, flags:{ acto3_inicio:true } },
    next:'q_main_05_verdad',
  },
  q_main_05_verdad: {
    id:'q_main_05_verdad', type:'main', act:3,
    title:'La Verdad',
    description:'Sabes la verdad. Ahora debes exponerla sin que te maten antes.',
    objectives:[
      { id:'o_prueba', type:'collect', target:'mat:carta_real', amount:1, text:'Consigue la carta del Rey como prueba' },
      { id:'o_volver', type:'visit',   target:'ciudad_pobre',   text:'Vuelve a los Barrios Bajos a salvo' },
    ],
    rewards:{ xp:500, flags:{ verdad_expuesta:true }, addRep:{ pueblo:30, refugiados:10 } },
    next:'q_main_06_armas_legendarias',
  },
  q_main_06_armas_legendarias: {
    id:'q_main_06_armas_legendarias', type:'main', act:4,
    title:'Armas Legendarias',
    description:'El Herrero de las Ruinas puede forjar lo que necesitas para matar al monstruo.',
    objectives:[
      { id:'o_esquirla', type:'collect', target:'mat:esquirla_legendaria', amount:1, text:'Consigue una esquirla legendaria' },
      { id:'o_gemas',    type:'collect', target:'mat:gem', amount:3, text:'Consigue 3 gemas arcanas' },
      { id:'o_herrero',  type:'talk',    target:'herrero_legendario', text:'Vuelve con el Herrero' },
    ],
    rewards:{ xp:800, flags:{ acto4_completo:true } },
    next:'q_main_07_venganza',
  },
  q_main_07_venganza: {
    id:'q_main_07_venganza', type:'main', act:5,
    title:'La Venganza',
    description:'Es hora. Viaja al Corazón del Legendario y termina lo que empezó hace tres lunas.',
    objectives:[
      { id:'o_entrar', type:'visit', target:'zona_jefe', text:'Entra en la Zona del Jefe' },
    ],
    rewards:{ xp:2000, flags:{ juego_completado:true }, playMemory:'mem_final' },
    next:null,
  },

  // ============ SECUNDARIAS ============
  q_side_01_conejos: {
    id:'q_side_01_conejos', type:'side', act:1,
    title:'Los Conejos del Bosque',
    description:'La anciana del bosque quiere que acaricies 5 conejos. Dice que traen suerte.',
    objectives:[
      { id:'o_pet', type:'pet', target:'bunny', amount:5, text:'Acaricia 5 conejos' },
    ],
    rewards:{ xp:80, items:[{ key:'food:bread', qty:5 }], addRep:{ pueblo:5 } },
  },
  q_side_02_minero: {
    id:'q_side_02_minero', type:'side', act:2,
    title:'El Minero Perdido',
    description:'Borin, un minero atrapado en la montaña, te pide 10 menas de hierro.',
    objectives:[
      { id:'o_hierro',   type:'collect', target:'mat:rawIron', amount:10, text:'Recoge 10 hierros en bruto' },
      { id:'o_entregar', type:'talk',    target:'minero_perdido', text:'Entrega los hierros a Borin' },
    ],
    rewards:{ xp:150, items:[{ key:'tool:iron_pick', qty:1 }], addRep:{ pueblo:10 } },
  },
  q_side_03_rumores: {
    id:'q_side_03_rumores', type:'side', act:2,
    title:'Rumores por el Pueblo',
    description:'Tobias te pide que escuches 3 rumores distintos para él.',
    objectives:[
      { id:'o_rumor', type:'collect', target:'mat:rumor_carta', amount:3, text:'Recoge 3 rumores' },
      { id:'o_tobias', type:'talk',   target:'tobias', text:'Vuelve con Tobias' },
    ],
    rewards:{ xp:120, coins:50, addRep:{ mercaderes:10 } },
  },
  q_side_04_ciudad_rica: {
    id:'q_side_04_ciudad_rica', type:'side', act:3,
    title:'El Jardín Prohibido',
    description:'Fenn, el jardinero del distrito rico, quiere la flor de los dioses verdes de la jungla.',
    objectives:[
      { id:'o_flor',       type:'collect', target:'mat:flor_jungla', amount:1, text:'Consigue la flor de la jungla' },
      { id:'o_entregarflor', type:'talk',   target:'jardinero', text:'Entrega la flor a Fenn' },
    ],
    rewards:{ xp:300, addRep:{ pueblo:20, consejo:5 } },
    unlockLevel:25,
  },
};

// ---------------- RECUERDOS / FLASHBACKS ----------------
export const MEMORIES = {
  mem_inicio: {
    id:'mem_inicio', title:'El Amanecer del Exilio',
    text:'Tu padre te enseñaba a montar. Tenías seis años. Él decía: "El trono no se hereda, se gana." No entendías entonces.',
    icon:'🐴', duration:7000,
  },
  mem_rey_habla: {
    id:'mem_rey_habla', title:'La Última Noche',
    text:'Tu padre escribía cartas hasta el amanecer. "Si algo me pasa", dijo, "no confíes en el Consejo. Confía en quien te mire sin miedo."',
    icon:'✉️', duration:7000,
  },
  mem_marin_pan: {
    id:'mem_marin_pan', title:'El Olor del Pan',
    text:'Una panadería en Valen. Marin reía. Su padre horneaba. El monstruo llegó un martes.',
    icon:'🍞', duration:6000,
  },
  mem_final: {
    id:'mem_final', title:'La Corona',
    text:'El monstruo cae. El pueblo te mira. Por primera vez en tres lunas, alguien te mira sin miedo. Tu padre estaría orgulloso.',
    icon:'👑', duration:8000,
  },
};

// ---------------- ESTRUCTURA DE 5 ACTOS ----------------
export const STORY = {
  acts: [
    { id:'act1', name:'El Exilio',   minLevel:1,  minRegion:0,  memories:['mem_inicio'] },
    { id:'act2', name:'La Red',      minLevel:10, minRegion:15, memories:['mem_marin_pan'] },
    { id:'act3', name:'La Verdad',   minLevel:30, minRegion:40, memories:['mem_rey_habla'] },
    { id:'act4', name:'La Venganza', minLevel:60, minRegion:70, memories:[] },
    { id:'act5', name:'La Reclama',  minLevel:90, minRegion:95, memories:['mem_final'] },
  ],

  // Triggers automáticos de memoria (revisados por evento)
  memoryTriggers: [
    { id:'mem_inicio',    when:{ level:{ min:1 } }, auto:true },
    { id:'mem_marin_pan', when:{ flags:{ conoce_marin:true } }, auto:true },
    { id:'mem_rey_habla', when:{ quests:{ q_main_02_carta:'completed' } }, auto:true },
    { id:'mem_final',     when:{ quests:{ q_main_07_venganza:'completed' } }, auto:true },
  ],

  // Hitos narrativos (diario/logros)
  milestones: [
    { id:'m_met_anciano', text:'Conociste al Anciano del Bosque',   when:{ flags:{ met_anciano:true } } },
    { id:'m_carta',       text:'Encontraste la carta del Rey',      when:{ flags:{ q1_completa:true } } },
    { id:'m_marin',       text:'Conociste a Marin, la refugiada',   when:{ flags:{ conoce_marin:true } } },
    { id:'m_ciudad_rica', text:'Entraste en la Ciudad Dorada',      when:{ flags:{ infiltrado_ciudad_rica:true } } },
    { id:'m_verr',        text:'Confrontaste a Lord Verr',         when:{ flags:{ verr_reconoce:true } } },
    { id:'m_verdad',      text:'Descubriste la verdad del Consejo', when:{ flags:{ verdad_revelada:true } } },
    { id:'m_armas',       text:'Forjaste armas legendarias',       when:{ flags:{ acto4_completo:true } } },
    { id:'m_final',       text:'Derrotaste al Monstruo Legendario', when:{ flags:{ juego_completado:true } } },
  ],
};
