// ============================================================
// ROTTEN EMPIRE — Fase 3 · biomas.js
// Contrato data-driven: el motor no conoce ningún bioma,
// solo lee esta estructura. Añadir un bioma = añadir un objeto.
// ============================================================

// Orden horizontal del mundo (x0 en tiles se calcula en world.js).
// gen: minHeight/maxHeight (0=cielo, 1=fondo), caveFrequency, treeDensity
// enemies/critters: [{id, weight}] — spawn ponderado; level = nivel mínimo de aparición
// lighting.ambient: 1 = sin capa de oscuridad; playerLight: 0-1 radio extra del jugador
// weather: partículas ambientales por bioma
// music: escala pentatónica (Hz) + tempo; sin assets externos
export const BIOMES = {
  reino_natal: {
    id:'reino_natal', name:'Ruinas de tu Reino', tier:1, unlockLevel:1, x0:0,
    gen:{ minHeight:0.26, maxHeight:0.34, caveFreq:0.18, treeDensity:0.13, rough:8 },
    tiles:{ surface:'#7a8a56', subsurface:'#6a5a3a', deep:'#4a4a58', accent:'#c0a050', skyTop:'#a8a8c8', skyBot:'#d8c8b0' },
    parallax:['#8a8aa8','#6a5a7a','#4a3a5a'],
    deco:{ lagoonDensity:0.3, ruinDensity:0.05, ruinColor:'#5a5a66' },
    resources:[ {id:'tile:4', lvl:1}, {id:'tile:3', lvl:1}, {id:'tile:9', lvl:2} ],
    enemies:[ {id:'slime', weight:50}, {id:'bandit', weight:30}, {id:'wolf', weight:20, minLevel:2} ],
    nightEnemies:[ {id:'walker', weight:45}, {id:'wisp', weight:25}, {id:'slime', weight:20}, {id:'bandit', weight:10, minLevel:2} ],
    critters:[ {id:'bunny', weight:50}, {id:'bird', weight:30}, {id:'squirrel', weight:20} ],
    music:{ scale:[196, 233.1, 261.6, 311.1, 349.2], t:0.9 },
    weather:{ type:'ash', density:0.20, color:'rgba(120,110,100,' },
    lighting:{ ambient:0.85, playerLight:0.15 },
    entryLine:'Un niño desterrado mira por última vez las cenizas de su hogar.',
  },
  bosque: {
    id:'bosque', name:'Bosque de los Susurros', tier:1, unlockLevel:1, x0:40,
    gen:{ minHeight:0.26, maxHeight:0.38, caveFreq:0.22, treeDensity:0.3, rough:10 },
    tiles:{ surface:'#4a9c3a', subsurface:'#7d5a36', deep:'#5a5a68', accent:'#6cc24a', skyTop:'#7ec3e8', skyBot:'#cfe8f2' },
    parallax:['#7ba8c4','#54859e','#3a6a78'],
    deco:{ lagoonDensity:0.5, treeDensity:0.30 },
    resources:[ {id:'tile:4', lvl:1}, {id:'tile:3', lvl:1}, {id:'tile:8', lvl:1}, {id:'tile:9', lvl:5} ],
    enemies:[ {id:'slime', weight:60}, {id:'wolf', weight:25, minLevel:3}, {id:'bandit', weight:15, minLevel:3} ],
    nightEnemies:[ {id:'walker', weight:40}, {id:'wisp', weight:30}, {id:'wolf', weight:20, minLevel:3}, {id:'slime', weight:10} ],
    critters:[ {id:'bunny', weight:50}, {id:'squirrel', weight:30}, {id:'bird', weight:20} ],
    music:{ scale:[220, 261.6, 293.7, 349.2, 392, 440, 523.2], t:0.65 },
    weather:{ type:'leaves', density:0.15, color:'rgba(120,190,80,' },
    lighting:{ ambient:0.95, playerLight:0 },
    entryLine:'El aire huele a tierra mojada y a algo antiguo.',
  },
  caverna: {
    id:'caverna', name:'Cavernas Profundas', tier:2, unlockLevel:3, x0:null, // bioma vertical: bajo superficie en cualquier x
    gen:{ minHeight:0.50, maxHeight:0.70, caveFreq:0.75, treeDensity:0, rough:6 },
    tiles:{ surface:'#8f8f96', subsurface:'#6a6a76', deep:'#3a3a48', accent:'#8ad0ff', skyTop:'#241f2e', skyBot:'#120e18' },
    parallax:['#3a3048','#2b2438','#1e1828'],
    deco:{ caveFlower:0.10, mushroom:0.06, cobweb:0.05 },
    resources:[ {id:'tile:3', lvl:1}, {id:'tile:8', lvl:1}, {id:'tile:9', lvl:2}, {id:'tile:10', lvl:10}, {id:'mat:gem', lvl:15} ],
    enemies:[ {id:'bat', weight:50}, {id:'spider', weight:30}, {id:'golem', weight:20, minLevel:8} ],
    critters:[ {id:'firefly', weight:60}, {id:'mouse', weight:40} ],
    music:{ scale:[110, 130.8, 146.8, 174.6, 196, 220], t:0.9 },
    weather:{ type:null, density:0 },
    lighting:{ ambient:0.45, playerLight:0.75 },
    entryLine:'La oscuridad respira. Algo brilla más allá.',
  },
  desierto: {
    id:'desierto', name:'El Gran Yermo', tier:2, unlockLevel:5, x0:170,
    gen:{ minHeight:0.24, maxHeight:0.32, caveFreq:0.15, treeDensity:0.04, rough:5, dunes:true },
    tiles:{ surface:'#e8cf8a', subsurface:'#d4b678', deep:'#8a6a3a', accent:'#54b054', skyTop:'#ffd98a', skyBot:'#ffefc0' },
    parallax:['#e8b070','#d09550','#b57e3a'],
    deco:{ lagoonDensity:0.1, cactusDensity:0.10 },
    resources:[ {id:'tile:7', lvl:1}, {id:'tile:21', lvl:1}, {id:'tile:10', lvl:8} ],
    enemies:[ {id:'scorpion', weight:45}, {id:'vulture', weight:30}, {id:'mummy', weight:25, minLevel:6} ],
    nightEnemies:[ {id:'walker', weight:50}, {id:'wisp', weight:20}, {id:'scorpion', weight:30, minLevel:2} ],
    critters:[ {id:'lizard', weight:60}, {id:'camel', weight:40} ],
    music:{ scale:[196, 233.1, 261.6, 311.1, 349.2, 392], t:0.8 },
    weather:{ type:'sand', density:0.35, color:'rgba(220,190,130,' },
    lighting:{ ambient:1.0, playerLight:0 },
    entryLine:'El sol golpea como una sentencia.',
  },
  montana: {
    id:'montana', name:'Picos de la Ruina', tier:3, unlockLevel:10, x0:250,
    gen:{ minHeight:0.14, maxHeight:0.30, caveFreq:0.30, treeDensity:0.09, rough:18 }, // terreno alto y escarpado
    tiles:{ surface:'#9a9aa4', subsurface:'#7a7a88', deep:'#5a5a6a', accent:'#c8c8d8', skyTop:'#9cc4e8', skyBot:'#dce8f5' },
    parallax:['#8aa0b8','#5a6a80','#4a5a70'],
    deco:{ lagoonDensity:0.55, spikeDensity:0.06, waterfallDensity:0.50 },
    resources:[ {id:'tile:3', lvl:1}, {id:'tile:9', lvl:5}, {id:'tile:8', lvl:1} ],
    enemies:[ {id:'eagle', weight:30}, {id:'goat', weight:40}, {id:'golem', weight:30, minLevel:12} ],
    nightEnemies:[ {id:'walker', weight:45}, {id:'wisp', weight:25}, {id:'goat', weight:30, minLevel:3} ],
    critters:[ {id:'marmot', weight:40}, {id:'goat_kid', weight:30}, {id:'hawk', weight:30} ],
    music:{ scale:[246.9, 293.7, 329.6, 392, 440], t:0.7 },
    weather:{ type:'wind', density:0.25, color:'rgba(200,210,230,' },
    lighting:{ ambient:0.9, playerLight:0 },
    entryLine:'El viento silba entre rocas que han visto imperios caer.',
  },
  nieve: {
    id:'nieve', name:'Tierras Heladas', tier:4, unlockLevel:15, x0:320,
    gen:{ minHeight:0.22, maxHeight:0.34, caveFreq:0.35, treeDensity:0.16, rough:9 },
    tiles:{ surface:'#e8f0fa', subsurface:'#b8c8dc', deep:'#7a8aa4', accent:'#ffffff', skyTop:'#b8d4f0', skyBot:'#e8f2fc' },
    parallax:['#c0d0e8','#8aa0c0','#6a80a0'],
    deco:{ lagoonDensity:0.45, pineDensity:0.20, snowCap:true, waterfallDensity:0.45 },
    resources:[ {id:'tile:3', lvl:1}, {id:'tile:9', lvl:5}, {id:'tile:26', lvl:10} ], // 26 = hielo
    enemies:[ {id:'frost_wolf', weight:45}, {id:'ice_specter', weight:30, minLevel:18}, {id:'polar_bear', weight:25, minLevel:20} ],
    nightEnemies:[ {id:'wisp', weight:40}, {id:'walker', weight:35}, {id:'frost_wolf', weight:25, minLevel:6} ],
    critters:[ {id:'penguin', weight:40}, {id:'arctic_fox', weight:30}, {id:'seal', weight:30} ],
    music:{ scale:[261.6, 311.1, 349.2, 415.3, 466.2], t:1.1 },
    weather:{ type:'snow', density:0.5, color:'rgba(255,255,255,' },
    lighting:{ ambient:0.8, playerLight:0.2 },
    entryLine:'El frío muerde, pero aquí nada se olvida.',
  },
  ciudad_pobre: {
    id:'ciudad_pobre', name:'Barrios Bajos de Valen', tier:3, unlockLevel:12, x0:390,
    gen:{ minHeight:0.24, maxHeight:0.30, caveFreq:0.10, treeDensity:0.05, rough:4, flat:true }, // terreno plano urbano
    tiles:{ surface:'#8a7a5a', subsurface:'#6a5a42', deep:'#4a4a52', accent:'#a89468', skyTop:'#98a8b8', skyBot:'#c8c0a8' },
    parallax:['#6a6a7a','#4a4a5a','#3a3a48'],
    deco:{ lagoonDensity:0.15, houseDensity:0.12, houseColor:'#5a4a3a', lampDensity:0.08 },
    resources:[ {id:'tile:4', lvl:1}, {id:'tile:3', lvl:1}, {id:'tile:9', lvl:3} ],
    enemies:[ {id:'thug', weight:50}, {id:'stray_dog', weight:30}, {id:'big_thug', weight:20, minLevel:14} ],
    nightEnemies:[ {id:'walker', weight:40}, {id:'wisp', weight:15}, {id:'thug', weight:45, minLevel:5} ],
    critters:[ {id:'city_cat', weight:50}, {id:'pigeon', weight:30}, {id:'rat', weight:20} ],
    music:{ scale:[174.6, 207.7, 233.1, 277.2, 311.1], t:0.75 },
    weather:{ type:'none', density:0 },
    lighting:{ ambient:0.75, playerLight:0.3 },
    entryLine:'Aquí nadie mira dos veces a un niño desterrado.',
  },
  jungla: {
    id:'jungla', name:'Jungla de los Dioses Verdes', tier:5, unlockLevel:30, x0:450,
    gen:{ minHeight:0.20, maxHeight:0.36, caveFreq:0.40, treeDensity:0.42, rough:12 },
    tiles:{ surface:'#3aa04a', subsurface:'#2a7a34', deep:'#1a5a28', accent:'#8ae05a', skyTop:'#8ac8b0', skyBot:'#d8f0c8' },
    parallax:['#5aa86a','#3a7a4a','#2a5a38'],
    deco:{ lagoonDensity:0.55, jungleTreeDensity:0.42, vineDensity:0.12, waterfallDensity:0.35 },
    resources:[ {id:'tile:4', lvl:1}, {id:'tile:3', lvl:1}, {id:'tile:9', lvl:5}, {id:'mat:gem', lvl:35} ],
    enemies:[ {id:'snake', weight:40}, {id:'jaguar', weight:30, minLevel:32}, {id:'tribe_warrior', weight:30, minLevel:35} ],
    nightEnemies:[ {id:'walker', weight:40}, {id:'wisp', weight:25}, {id:'jaguar', weight:35, minLevel:10} ],
    critters:[ {id:'parrot', weight:40}, {id:'monkey', weight:40}, {id:'golden_frog', weight:20} ],
    music:{ scale:[220, 246.9, 293.7, 329.6, 392, 440], t:0.55 },
    weather:{ type:'rain', density:0.4, color:'rgba(140,180,230,' },
    lighting:{ ambient:0.8, playerLight:0.15 },
    entryLine:'La selva observa. Y no perdona.',
  },
  pantano: {
    id:'pantano', name:'Ciénaga de los Ahogados', tier:5, unlockLevel:35, x0:510,
    gen:{ minHeight:0.30, maxHeight:0.40, caveFreq:0.30, treeDensity:0.2, rough:3, swamp:true },
    tiles:{ surface:'#5a7a3a', subsurface:'#4a5a2a', deep:'#3a4a24', accent:'#8aa04a', skyTop:'#8a9a7a', skyBot:'#b8c0a0' },
    parallax:['#5a6a4a','#3a4a2a','#2a3a20'],
    deco:{ lagoonDensity:0.7, swampTreeDensity:0.20, puddleDensity:0.30 },
    resources:[ {id:'tile:4', lvl:1}, {id:'tile:3', lvl:1}, {id:'tile:16', lvl:28} ],
    enemies:[ {id:'crocodile', weight:40}, {id:'water_snake', weight:30}, {id:'swamp_specter', weight:30, minLevel:38} ],
    nightEnemies:[ {id:'walker', weight:35}, {id:'wisp', weight:35}, {id:'swamp_specter', weight:30, minLevel:8} ],
    critters:[ {id:'frog', weight:50}, {id:'dragonfly', weight:30}, {id:'turtle', weight:20} ],
    music:{ scale:[155.6, 185, 207.7, 233.1, 277.2], t:1.2 },
    weather:{ type:'fog', density:0.4, color:'rgba(180,190,170,' },
    lighting:{ ambient:0.65, playerLight:0.35 },
    entryLine:'Cada paso suena a algo que se hunde.',
  },
  ciudad_rica: {
    id:'ciudad_rica', name:'Distrito Dorado de Valen', tier:5, unlockLevel:25, x0:570,
    gen:{ minHeight:0.24, maxHeight:0.28, caveFreq:0.05, treeDensity:0.07, rough:3, flat:true },
    tiles:{ surface:'#e0cc8a', subsurface:'#c0a868', deep:'#8a7a4a', accent:'#ffd700', skyTop:'#ffe8a8', skyBot:'#fff2c8' },
    parallax:['#d8b860','#a88840','#806028'],
    deco:{ lagoonDensity:0.25, houseDensity:0.10, houseColor:'#c8a860', lampDensity:0.10, fountain:true },
    resources:[ {id:'tile:27', lvl:20}, {id:'tile:10', lvl:15}, {id:'tile:3', lvl:1} ], // 27 = mármol
    enemies:[ {id:'royal_guard', weight:50, minLevel:26}, {id:'assassin', weight:30, minLevel:28}, {id:'court_mage', weight:20, minLevel:30} ],
    nightEnemies:[ {id:'walker', weight:35}, {id:'wisp', weight:20}, {id:'assassin', weight:45, minLevel:8} ],
    critters:[ {id:'persian_cat', weight:40}, {id:'songbird', weight:30}, {id:'fancy_dog', weight:30} ],
    music:{ scale:[329.6, 392, 440, 493.9, 587.3], t:0.5 },
    weather:{ type:'petals', density:0.20, color:'rgba(255,180,200,' },
    lighting:{ ambient:0.95, playerLight:0 },
    entryLine:'El oro brilla más cuando sabes que te lo robaron.',
  },
  reino_castillo: {
    id:'reino_castillo', name:'Castillo de Valen', tier:7, unlockLevel:50, x0:630,
    gen:{ minHeight:0.20, maxHeight:0.32, caveFreq:0.20, treeDensity:0.08, rough:8, castle:true },
    tiles:{ surface:'#8a8a98', subsurface:'#6a6a7a', deep:'#4a4a5c', accent:'#c0a050', skyTop:'#3a3a4a', skyBot:'#5a5a70' },
    parallax:['#2a2a3a','#1e1e2c','#14141f'],
    deco:{ lagoonDensity:0.2, castleDensity:0.06, wallDensity:0.10 },
    resources:[ {id:'tile:3', lvl:1}, {id:'tile:9', lvl:10}, {id:'tile:27', lvl:45} ],
    enemies:[ {id:'fallen_knight', weight:40, minLevel:52}, {id:'royal_archer', weight:30, minLevel:55}, {id:'royal_guard', weight:30, minLevel:58} ],
    nightEnemies:[ {id:'walker', weight:45}, {id:'wisp', weight:20}, {id:'fallen_knight', weight:35, minLevel:12} ],
    critters:[ {id:'raven', weight:50}, {id:'royal_cat', weight:30}, {id:'castle_mouse', weight:20} ],
    music:{ scale:[110, 130.8, 164.8, 196, 220, 261.6], t:0.85 },
    weather:{ type:'ash', density:0.15, color:'rgba(100,100,110,' },
    lighting:{ ambient:0.6, playerLight:0.35 },
    entryLine:'Aquí te llamaron traidor. Aquí empezará la verdad.',
  },
  zona_jefe: {
    id:'zona_jefe', name:'El Corazón del Legendario', tier:10, unlockLevel:95, x0:690,
    gen:{ minHeight:0.28, maxHeight:0.40, caveFreq:0.50, treeDensity:0.0, rough:14 },
    tiles:{ surface:'#3a1830', subsurface:'#2a1020', deep:'#1a0a18', accent:'#ff2a6a', skyTop:'#1a0a12', skyBot:'#3a0a1e' },
    parallax:['#3a0a1e','#5a0a2a','#7a0a34'],
    deco:{ spikeDensity:0.10, spikeColor:'#8a1836' },
    resources:[ {id:'mat:gem', lvl:90}, {id:'tile:9', lvl:50} ],
    enemies:[ {id:'shadow', weight:50, minLevel:95}, {id:'void_lord', weight:30, minLevel:98}, {id:'final_guardian', weight:20, minLevel:100} ],
    nightEnemies:[ {id:'shadow', weight:40, minLevel:20}, {id:'walker', weight:35}, {id:'wisp', weight:25} ],
    critters:[ {id:'free_soul', weight:50} ], // almas liberadas: los animalitos de la zona del jefe
    music:{ scale:[103.8, 123.5, 138.6, 155.6, 185], t:1.3 },
    weather:{ type:'red_ash', density:0.4, color:'rgba(255,60,90,' },
    lighting:{ ambient:0.30, playerLight:0.6 },
    entryLine:'Aquí terminó tu padre. Aquí empieza tu venganza.',
  },
};

// Orden horizontal para world.js (caverna es vertical, va aparte)
export const BIOME_ORDER = ['reino_natal','bosque','desierto','montana','nieve','ciudad_pobre','jungla','pantano','ciudad_rica','reino_castillo','zona_jefe'];

// Ancho del mundo total en tiles (cada bioma ~70-90 tiles + zona Jefe al final)
export const WORLD_W_TILES = 760;

// Selección ponderada (enemigos/critters con weight)
export function pickWeighted(list, rng=Math.random, filter=()=>true){
  const avail = list.filter(filter);
  if (!avail.length) return null;
  const total = avail.reduce((s,e)=>s+e.weight, 0);
  let r = rng() * total;
  for (const e of avail){ r -= e.weight; if (r <= 0) return e; }
  return avail[avail.length-1];
}
