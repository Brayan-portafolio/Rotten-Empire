// ============================================================
// ROTTEN EMPIRE — Fase 2 · data.js
// Tiles, items, recetas, biomas, enemigos, loot y SFX (data-driven)
// ============================================================

// ---------------- TILES ----------------
export const T = {
  AIR:0, GRASS:1, DIRT:2, STONE:3, WOOD:4, LEAF:5, PLANK:6, SAND:7,
  COAL:8, IRON:9, GOLD:10, GEM:11, BEDROCK:12, TORCH:13, WORKBENCH:14, FURNACE:15,
  CAVE_FLOWER:16, MUSHROOM:17, COBWEB:18, ANVIL:19, LAVA:20,
  SANDSTONE:21, CACTUS:22, CAMPFIRE:23, GLASS:24,
};

export const TILE_DEF = {
  [T.AIR]:       { name:'Aire', solid:false },
  [T.GRASS]:     { name:'Hierba',  solid:true,  col:'#3f7d2f', top:'#5a9e3f', hard:250, drop:'tile:2', hp:35, tool:0 },
  [T.DIRT]:      { name:'Tierra',  solid:true,  col:'#6b4a2b', hard:200, drop:'tile:2', hp:30, tool:0 },
  [T.STONE]:     { name:'Roca',    solid:true,  col:'#7a7a7f', hard:400, drop:'tile:3', hp:60, tool:1 },
  [T.WOOD]:      { name:'Tronco',  solid:true,  col:'#6e4f2e', hard:300, drop:'tile:4', hp:45, tool:0 },
  [T.LEAF]:      { name:'Hojas',   solid:false, col:'#2e6b2a', hard:80,  drop:'tile:5', hp:8, tool:0, chance:.4 },
  [T.PLANK]:     { name:'Tablas',  solid:true,  col:'#a5793f', hard:220, drop:'tile:6', hp:30, tool:0 },
  [T.SAND]:      { name:'Arena',   solid:true,  col:'#d9c07a', hard:150, drop:'tile:7', hp:22, tool:0 },
  [T.COAL]:      { name:'Carbón',  solid:true,  col:'#3a3a40', spark:'#cfcfcf', hard:500, drop:'mat:coal', hp:70, tool:1, n:[1,2] },
  [T.IRON]:      { name:'Hierro',  solid:true,  col:'#b0917a', spark:'#e8d8c8', hard:800, drop:'tile:9', hp:100, tool:2 },
  [T.GOLD]:      { name:'Oro',     solid:true,  col:'#c9a227', spark:'#ffe9a0', hard:1100, drop:'tile:10', hp:130, tool:2 },
  [T.GEM]:       { name:'Gema',    solid:true,  col:'#7a3ac9', spark:'#c9a0ff', hard:1400, drop:'mat:gem', hp:160, tool:2 },
  [T.BEDROCK]:   { name:'Roca madre', solid:true, col:'#1c1a22', hard:Infinity, drop:null, hp:Infinity, tool:9 },
  [T.TORCH]:     { name:'Antorcha', solid:false, col:'#ffcc55', light:true, hard:60, drop:'tile:13', hp:6, tool:0 },
  [T.WORKBENCH]: { name:'Mesa de trabajo', solid:false, col:'#b5854a', station:'craft', hard:250, drop:'tile:14', hp:30, tool:0 },
  [T.FURNACE]:   { name:'Horno',   solid:false, col:'#8a8a92', station:'smelt', light:true, hard:400, drop:'tile:15', hp:50, tool:1 },
  [T.CAVE_FLOWER]:{name:'Flor de caverna', solid:false, col:'#8ad0ff', light:true, hard:40, drop:'tile:16', hp:4, tool:0 },
  [T.MUSHROOM]:  { name:'Champiñón', solid:false, col:'#d96a6a', light:true, hard:40, drop:'tile:17', hp:4, tool:0 },
  [T.COBWEB]:    { name:'Telaraña', solid:false, col:'#d8d8e8', hard:70, drop:'tile:18', hp:7, tool:0 },
  [T.ANVIL]:     { name:'Yunque',  solid:false, col:'#5a5a66', station:'forge', light:true, hard:600, drop:'tile:19', hp:70, tool:1 },
  [T.LAVA]:      { name:'Lava',    solid:false, col:'#ff6a1a', hazard:40, dmgType:'fire', hard:Infinity, drop:null, hp:Infinity, tool:9 },
  [T.SANDSTONE]: { name:'Arenisca', solid:true,  col:'#c9a96a', hard:300, drop:'tile:21', hp:45, tool:1 },
  [T.CACTUS]:    { name:'Cactus',  solid:true,  col:'#4a9e4a', hard:180, drop:'tile:22', hp:25, tool:0 },
  [T.CAMPFIRE]:  { name:'Fogata',  solid:false, col:'#ff8a3a', light:true, checkpoint:true, hard:120, drop:'tile:23', hp:14, tool:0 },
  [T.GLASS]:     { name:'Vidrio',  solid:true,  col:'rgba(180,220,240,.45)', hard:110, drop:'tile:24', hp:14, tool:0 },
};

// ---------------- BIOMAS ----------------
// Regiones horizontales del mundo (en tiles). DESERT_X marca la transición bosque↔desierto.
export const DESERT_X = 170;
export const CAVE_Y_FRAC = 0.42; // debajo de esta fracción de altura (bajo superficie+4) se considera caverna

export const BIOMES = {
  bosque: {
    id:'bosque', name:'Bosque Marchito', zone:1,
    sky:['#8fb8d8','#c9d8e2'],
    parallax:['#5a7d9a','#3f5f7a','#2a4a5e'],
    enemies:['slime','wolf','bandit'],
    critters:['bunny','bird','squirrel'],
    music:[220, 261.6, 293.7, 349.2, 392, 440, 523.2],
    musicT:.65,
  },
  desierto: {
    id:'desierto', name:'Desierto del Rey Muerto', zone:2,
    sky:['#e8c898','#f0dcaa'],
    parallax:['#d9b078','#c09058','#a87840'],
    enemies:['scorpion','mummy','vulture'],
    critters:['lizard','camel'],
    music:[196, 233.1, 261.6, 311.1, 349.2, 392],
    musicT:.8,
  },
  caverna: {
    id:'caverna', name:'Cavernas Podridas', zone:3,
    sky:['#141210','#0a0806'],
    parallax:['#221d16','#2b241a','#1a1610'],
    enemies:['bat','spider','golem'],
    critters:['firefly','mouse'],
    music:[110, 130.8, 146.8, 174.6, 196, 220],
    musicT:.9,
  },
};

// ---------------- ITEMS ----------------
// Cada item: nombre, icono, tipo, stackable, rarity, stats, description
export const ITEMS = {
  tile: {
    2:  { name:'Tierra',  icon:'🟫', desc:'Suelo humilde del bosque.' },
    3:  { name:'Roca',    icon:'⬜', desc:'Piedra gris, firme.' },
    4:  { name:'Tronco',  icon:'🪵', desc:'Madera recién cortada.' },
    5:  { name:'Hojas',   icon:'🍃', desc:'Follaje suave.' },
    6:  { name:'Tablas',  icon:'🟧', desc:'Madera procesada.' },
    7:  { name:'Arena',   icon:'🟨', desc:'Se funde en vidrio.' },
    9:  { name:'Mena de hierro', icon:'🪨', desc:'Fundir en el horno.' },
    10: { name:'Mena de oro', icon:'🥇', desc:'Fundir en el horno.' },
    13: { name:'Antorcha', icon:'🕯️', desc:'Ahuyenta la oscuridad.' },
    14: { name:'Mesa de trabajo', icon:'🛠️', desc:'Estación de crafteo básica.' },
    15: { name:'Horno',   icon:'🔥', desc:'Fundir minerales.' },
    16: { name:'Flor de caverna', icon:'💠', desc:'Luminosa y fibrosa.' },
    17: { name:'Champiñón', icon:'🍄', desc:'Comestible asado.' },
    18: { name:'Telaraña', icon:'🕸️', desc:'Pegajosa y fuerte.' },
    19: { name:'Yunque',  icon:'⚒️', desc:'Forjar armas y armaduras.' },
    21: { name:'Arenisca', icon:'🟫', desc:'Piedra calcárea del desierto.' },
    22: { name:'Cactus',  icon:'🌵', desc:'Pinchona pero útil.' },
    23: { name:'Fogata',  icon:'🏕️', desc:'Colócala: será tu punto de control.' },
    24: { name:'Vidrio',  icon:'🔷', desc:'Transparente y frágil.' },
  },
  mat: {
    coal:    { name:'Carbón',      icon:'⚫', desc:'Combustible básico.' },
    rawIron: { name:'Hierro en bruto', icon:'🔗', desc:'Fundido del mineral.' },
    rawGold: { name:'Oro en bruto', icon:'🪙', desc:'Metal codiciado.' },
    gem:     { name:'Gema arcana', icon:'💎', rarity:'epic', desc:'Late con poder antiguo.' },
    fiber:   { name:'Fibra',       icon:'🌿', desc:'De hierbas silvestres.' },
    slime:   { name:'Gelatina',   icon:'🫧', desc:'Residuo elástico de limo.' },
    arrow:   { name:'Flecha',      icon:'🪶', desc:'Munición para el arco.' },
  },
  tool: {
    wood_pick:   { name:'Pico de madera',  icon:'⛏️', rarity:'common', dmg:5,  speed:1.0, range:3.6, desc:'Pica tierra y madera.' },
    stone_pick:  { name:'Pico de piedra',  icon:'⛏️', rarity:'common', dmg:7,  speed:1.3, range:3.9, desc:'Pica piedra.' },
    iron_pick:   { name:'Pico de hierro',  icon:'⛏️', rarity:'rare', dmg:10, speed:1.7, range:4.2, desc:'Pica oro y gemas.' },
    steel_pick:  { name:'Pico de acero',   icon:'⛏️', rarity:'epic', dmg:16, speed:2.2, range:4.6, desc:'Devora la roca.' },
    wood_sword:  { name:'Espada de madera', icon:'🗡️', rarity:'common', dmg:9,  kb:5, desc:'Mejor que las manos.' },
    stone_sword: { name:'Espada de piedra', icon:'🗡️', rarity:'common', dmg:14, kb:6, desc:'Con filo tallado.' },
    iron_sword:  { name:'Espada de hierro', icon:'⚔️', rarity:'rare', dmg:22, kb:7, desc:'Arma de soldado.' },
    steel_sword: { name:'Espada de acero',  icon:'⚔️', rarity:'epic', dmg:32, kb:8, desc:'La hoja de un príncipe.' },
    bow:         { name:'Arco',            icon:'🏹', rarity:'rare', dmg:11, ranged:true, desc:'Consume flechas del inventario.' },
  },
  armor: {
    fiber_vest: { name:'Chaleco de fibra', icon:'🧥', rarity:'common', def:2, desc:'Abrigo humilde.' },
    leather_vest:{name:'Armadura de cuero', icon:'🧥', rarity:'common', def:4, desc:'Cuero curtido.' },
    iron_vest:  { name:'Coraza de hierro', icon:'🥼', rarity:'rare', def:7, desc:'Protección seria.' },
  },
  food: {
    berry:  { name:'Bayas',  icon:'🫐', heal:10, desc:'Dulces y jugosas.' },
    mushroom:{ name:'Champiñón asado', icon:'🍽️', heal:25, desc:'Caliente del horno.' },
    bread:  { name:'Pan',    icon:'🍞', heal:20, desc:'Reconfortante.' },
    cactus_fruit:{ name:'Fruta de cactus', icon:'🍐', heal:15, desc:'Refrescante del desierto.' },
  },
  power: {
    heart_amulet: { name:'Amuleto de corazón', icon:'💗', rarity:'epic', maxhp:20, desc:'Llevado encima: +20 de vida máxima.' },
  },
};

// Desglose de item key 'tipo:id' + valores por defecto
export function itemInfo(key){
  if (!key || typeof key !== 'string' || !key.includes(':')) return null;
  const [cat, id] = key.split(':');
  const def = ITEMS[cat] && ITEMS[cat][id];
  if (!def) return null;
  return {
    cat, id, ...def,
    stackable: cat==='tile' || cat==='mat' || cat==='food',
  };
}
export const tileItem = (id)=> ITEMS.tile[id] || null;

// ---------------- RECETAS ----------------
// estación: null = a mano · craft = mesa · smelt = horno · forge = yunque
// lvl: nivel mínimo del jugador para verla desbloqueada
export const RECIPES = [
  { out:'tile:6',  n:2, need:{ 'tile:4':1 }, station:null, lvl:1 },
  { out:'tile:14', n:1, need:{ 'tile:6':8 }, station:null, lvl:1 },
  { out:'tile:23', n:1, need:{ 'tile:4':4, 'mat:coal':2 }, station:null, lvl:1 },   // fogata-checkpoint
  { out:'mat:fiber', n:2, need:{ 'tile:16':1 }, station:null, lvl:1 },
  { out:'food:berry', n:2, need:{ 'tile:16':2 }, station:null, lvl:1 },
  { out:'tile:13', n:3, need:{ 'tile:4':1, 'mat:coal':1 }, station:'craft', lvl:1 },
  { out:'tile:15', n:1, need:{ 'tile:3':12, 'mat:coal':3 }, station:'craft', lvl:1 },
  { out:'tool:wood_pick', n:1, need:{ 'tile:4':6, 'tile:6':3 }, station:'craft', lvl:1 },
  { out:'tool:wood_sword', n:1, need:{ 'tile:4':4, 'tile:6':2 }, station:'craft', lvl:1 },
  { out:'tool:stone_pick', n:1, need:{ 'tile:3':8, 'tile:6':4 }, station:'craft', lvl:2 },
  { out:'tool:stone_sword', n:1, need:{ 'tile:3':6, 'tile:6':3 }, station:'craft', lvl:3 },
  { out:'armor:fiber_vest', n:1, need:{ 'mat:fiber':6 }, station:'craft', lvl:2 },
  { out:'tool:bow', n:1, need:{ 'tile:4':3, 'mat:fiber':4 }, station:'craft', lvl:4 },
  { out:'mat:arrow', n:4, need:{ 'tile:4':1, 'tile:3':1, 'mat:fiber':1 }, station:'craft', lvl:4 },
  { out:'armor:leather_vest', n:1, need:{ 'mat:fiber':4, 'mat:slime':4 }, station:'craft', lvl:5 },
  { out:'tile:19', n:1, need:{ 'mat:rawIron':5, 'tile:3':3 }, station:'smelt', lvl:6 },
  { out:'mat:rawIron', n:1, need:{ 'tile:9':1 }, station:'smelt', lvl:1 },
  { out:'mat:rawGold', n:1, need:{ 'tile:10':1 }, station:'smelt', lvl:1 },
  { out:'tile:24', n:2, need:{ 'tile:7':2 }, station:'smelt', lvl:5 },              // vidrio
  { out:'food:mushroom', n:1, need:{ 'tile:17':1 }, station:'smelt', lvl:1 },
  { out:'food:bread', n:1, need:{ 'mat:fiber':3, 'mat:slime':1 }, station:'smelt', lvl:3 },
  { out:'tool:iron_pick', n:1, need:{ 'mat:coal':4, 'mat:rawIron':6 }, station:'forge', lvl:7 },
  { out:'tool:iron_sword', n:1, need:{ 'mat:coal':3, 'mat:rawIron':5 }, station:'forge', lvl:7 },
  { out:'armor:iron_vest', n:1, need:{ 'mat:rawIron':8, 'mat:fiber':2 }, station:'forge', lvl:8 },
  { out:'power:heart_amulet', n:1, need:{ 'mat:gem':2, 'mat:rawGold':3 }, station:'forge', lvl:12 },
  { out:'tool:steel_pick', n:1, need:{ 'mat:gem':2, 'mat:rawIron':8, 'mat:coal':8 }, station:'forge', lvl:15 },
  { out:'tool:steel_sword', n:1, need:{ 'mat:gem':3, 'mat:rawIron':10, 'mat:coal':6 }, station:'forge', lvl:15 },
];

// ---------------- ENEMIGOS ----------------
// ai: patrol | runner | jumper | tank | ranged | flyer
export const ENEMY_DEF = {
  slime:    { name:'Limo',       hp:22, dmg:8,  speed:28, xp:8,  coins:[1,3],  color:'#7ac96a', w:26, h:20, ai:'patrol', aggro:170, knockMul:1 },
  wolf:     { name:'Lobo famélico', hp:34, dmg:11, speed:95, xp:16, coins:[2,5], color:'#8a8a92', w:28, h:20, ai:'runner', aggro:240, knockMul:1 },
  bandit:   { name:'Bandido',    hp:26, dmg:9,  speed:60, xp:18, coins:[4,9],  color:'#9a5a4a', w:16, h:26, ai:'ranged', aggro:300, range:190, shootCd:1.7, knockMul:1 },
  spider:   { name:'Araña de cueva', hp:20, dmg:7, speed:80, xp:12, coins:[1,4], color:'#4a3a5a', w:22, h:14, ai:'jumper', aggro:200, poison:true, knockMul:1.2 },
  golem:    { name:'Golem pequeño', hp:75, dmg:16, speed:22, xp:42, coins:[6,12], color:'#6a6a5a', w:30, h:28, ai:'tank', aggro:160, knockMul:.35 },
  bat:      { name:'Murciélago', hp:16, dmg:6, speed:46, xp:10, coins:[2,4], color:'#6a5a8a', w:22, h:18, ai:'flyer', aggro:150, knockMul:1 },
  scorpion: { name:'Escorpión',  hp:24, dmg:9, speed:105, xp:15, coins:[2,6], color:'#b8862a', w:26, h:16, ai:'runner', aggro:230, poison:true, knockMul:1.1 },
  mummy:    { name:'Momia real', hp:58, dmg:14, speed:26, xp:32, coins:[5,10], color:'#d8cba8', w:18, h:30, ai:'tank', aggro:170, knockMul:.5 },
  vulture:  { name:'Buitre',      hp:18, dmg:8, speed:60, xp:12, coins:[2,5], color:'#7a5a4a', w:24, h:16, ai:'flyer', aggro:190, knockMul:1 },
};

// ---------------- LOOT TABLES ----------------
// p = probabilidad de caer; n = [mín, máx]
export const LOOT = {
  slime:    [ {key:'mat:slime', p:.7, n:[1,2]} ],
  wolf:     [ {key:'mat:fiber', p:.5, n:[1,3]}, {key:'food:berry', p:.25, n:[1,2]} ],
  bandit:   [ {key:'mat:arrow', p:.5, n:[2,4]}, {key:'food:bread', p:.2, n:[1,1]}, {key:'mat:rawGold', p:.12, n:[1,1]} ],
  spider:   [ {key:'tile:18', p:.6, n:[1,3]}, {key:'mat:fiber', p:.3, n:[1,2]} ],
  golem:    [ {key:'tile:9', p:.5, n:[1,2]}, {key:'mat:coal', p:.6, n:[1,3]}, {key:'mat:gem', p:.08, n:[1,1]} ],
  bat:      [ {key:'mat:fiber', p:.2, n:[1,1]} ],
  scorpion: [ {key:'food:cactus_fruit', p:.35, n:[1,2]}, {key:'mat:fiber', p:.25, n:[1,2]} ],
  mummy:    [ {key:'tile:10', p:.4, n:[1,2]}, {key:'mat:fiber', p:.4, n:[1,3]}, {key:'power:heart_amulet', p:.02, n:[1,1]} ],
  vulture:  [ {key:'mat:fiber', p:.35, n:[1,2]} ],
};

// ---------------- CRITTERS (fauna tierna acariciable) ----------------
export const CRITTER_DEF = {
  bunny:   { name:'Conejito', color:'#e8d8c8', w:16, h:14, xp:1, kind:'hopper' },
  bird:    { name:'Pajarillo', color:'#e8b23a', w:14, h:12, xp:1, kind:'bird' },
  squirrel:{ name:'Ardilla',  color:'#b06a3a', w:14, h:12, xp:1, kind:'hopper' },
  lizard:  { name:'Lagartija', color:'#9ac96a', w:16, h:10, xp:1, kind:'hopper' },
  camel:   { name:'Camejito', color:'#d8b88a', w:26, h:20, xp:1, kind:'hopper' },
  firefly: { name:'Luciérnaga', color:'#ffe98a', w:8, h:8, xp:1, kind:'bird', glow:true },
  mouse:   { name:'Ratoncito', color:'#a8a8b8', w:12, h:10, xp:1, kind:'hopper' },
};

// ---------------- AUDIO (síntesis WebAudio, sin assets) ----------------
export const SFX = {
  jump:   { f:420, slide:180, dur:.12, type:'square', vol:.18 },
  land:   { f:150, slide:60,  dur:.08, type:'triangle', vol:.15 },
  mine:   { f:220, slide:160, dur:.05, type:'square', vol:.10 },
  break:  { f:320, slide:80,  dur:.10, type:'sawtooth', vol:.14 },
  place:  { f:500, slide:380, dur:.07, type:'triangle', vol:.12 },
  coin:   { f:880, slide:1320, dur:.12, type:'sine', vol:.16 },
  hit:    { f:200, slide:90,  dur:.10, type:'sawtooth', vol:.18 },
  hurt:   { f:300, slide:120, dur:.16, type:'square', vol:.2 },
  kill:   { f:520, slide:130, dur:.18, type:'triangle', vol:.15 },
  dash:   { f:640, slide:220, dur:.14, type:'sawtooth', vol:.14 },
  shot:   { f:900, slide:300, dur:.09, type:'sine', vol:.12 },
  pet:    { f:700, seq:[700,880], dur:.09, type:'sine', vol:.14 },
  eat:    { f:350, seq:[300,380,320], dur:.07, type:'triangle', vol:.15 },
  error:  { f:180, slide:120, dur:.14, type:'square', vol:.12 },
  level:  { f:523, seq:[523,659,784,1046], dur:.1, type:'triangle', vol:.2 },
  ui:     { f:600, slide:640, dur:.05, type:'sine', vol:.1 },
  craft:  { f:392, seq:[392,494,587], dur:.09, type:'triangle', vol:.16 },
};

export const RARITY_COLORS = { common:'#cbbf9a', rare:'#7ab0d8', epic:'#b07ad8', legendary:'#e8b23a' };
