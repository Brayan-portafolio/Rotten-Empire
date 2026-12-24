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
  SNOW:25, ICE:26, MARBLE:27, PINE:28, RUIN_BRICK:29, CITY_BRICK:30,
  GOLD_BRICK:31, CASTLE_BRICK:32, JUNGLE_TREE:33, VINE:34, SWAMP_TREE:35, PUDDLE:36,
  WATERFALL:37, BOSS_ALTAR:38, WATER:39,
  // --- F6.3: muebles y construcción de casas ---
  CHAIR:40, PAINTING:41, CANDELABRUM:42, HOUSE_WALL:43, CHEST:44,
};

export const TILE_DEF = {
  [T.AIR]:       { name:'Aire', solid:false },
  [T.GRASS]:     { name:'Hierba',  solid:true,  col:'#4a9c3a', top:'#6cc24a', hard:250, drop:'tile:2', hp:35, tool:0 },
  [T.DIRT]:      { name:'Tierra',  solid:true,  col:'#7d5a36', hard:200, drop:'tile:2', hp:30, tool:0 },
  [T.STONE]:     { name:'Roca',    solid:true,  col:'#8f8f96', hard:400, drop:'tile:3', hp:60, tool:0 },
  [T.WOOD]:      { name:'Tronco',  solid:false, col:'#8a6438', hard:300, drop:'tile:4', hp:45, tool:0, background:true }, // QOL: árbol de fondo, camina libre, pica con puños (estilo Terraria)
  [T.LEAF]:      { name:'Hojas',   solid:false, col:'#3f8f34', hard:80,  drop:'tile:5', hp:8, tool:0, chance:.4 },
  [T.PLANK]:     { name:'Tablas',  solid:true,  col:'#bd8f4a', hard:220, drop:'tile:6', hp:30, tool:0 },
  [T.SAND]:      { name:'Arena',   solid:true,  col:'#e8cf8a', hard:150, drop:'tile:7', hp:22, tool:0 },
  [T.COAL]:      { name:'Carbón',  solid:true,  col:'#4a4a52', spark:'#d8d8e0', hard:500, drop:'mat:coal', hp:70, tool:0, n:[1,2] },
  [T.IRON]:      { name:'Hierro',  solid:true,  col:'#c4a488', spark:'#f0dcc8', hard:800, drop:'tile:9', hp:100, tool:1 },
  [T.GOLD]:      { name:'Oro',     solid:true,  col:'#e0bb30', spark:'#fff0a0', hard:1100, drop:'tile:10', hp:130, tool:1 },
  [T.GEM]:       { name:'Gema',    solid:true,  col:'#9a52e8', spark:'#d8a8ff', hard:1400, drop:'mat:gem', hp:160, tool:1 },
  [T.BEDROCK]:   { name:'Roca madre', solid:true, col:'#2c2833', hard:Infinity, drop:null, hp:Infinity, tool:9 },
  [T.TORCH]:     { name:'Antorcha', solid:false, col:'#ffcc55', light:true, hard:60, drop:'tile:13', hp:6, tool:0 },
  [T.WORKBENCH]: { name:'Mesa de trabajo', solid:false, col:'#b5854a', station:'craft', hard:250, drop:'tile:14', hp:30, tool:0 },
  [T.FURNACE]:   { name:'Horno',   solid:false, col:'#8a8a92', station:'smelt', light:true, hard:400, drop:'tile:15', hp:50, tool:0 },
  [T.CAVE_FLOWER]:{name:'Flor de caverna', solid:false, col:'#8ad0ff', light:true, hard:40, drop:'tile:16', hp:4, tool:0 },
  [T.MUSHROOM]:  { name:'Champiñón', solid:false, col:'#d96a6a', light:true, hard:40, drop:'tile:17', hp:4, tool:0 },
  [T.COBWEB]:    { name:'Telaraña', solid:false, col:'#d8d8e8', hard:70, drop:'tile:18', hp:7, tool:0 },
  [T.ANVIL]:     { name:'Yunque',  solid:false, col:'#5a5a66', station:'forge', light:true, hard:600, drop:'tile:19', hp:70, tool:0 },
  [T.LAVA]:      { name:'Lava',    solid:false, col:'#ff6a1a', hazard:40, dmgType:'fire', hard:Infinity, drop:null, hp:Infinity, tool:9 },
  [T.SANDSTONE]: { name:'Arenisca', solid:true,  col:'#d4b678', hard:300, drop:'tile:21', hp:45, tool:0 },
  [T.CACTUS]:    { name:'Cactus',  solid:true,  col:'#54b054', hard:180, drop:'tile:22', hp:25, tool:0 },
  [T.CAMPFIRE]:  { name:'Fogata',  solid:false, col:'#ff8a3a', light:true, checkpoint:true, hard:120, drop:'tile:23', hp:14, tool:0 },
  [T.GLASS]:     { name:'Vidrio',  solid:true,  col:'rgba(180,220,240,.45)', hard:110, drop:'tile:24', hp:14, tool:0 },
  // --- Fase 3 ---
  [T.SNOW]:      { name:'Nieve',   solid:true,  col:'#eef4ff', top:'#ffffff', hard:110, drop:'tile:25', hp:16, tool:0 },
  [T.ICE]:       { name:'Hielo',   solid:true,  col:'#a8d8f0', top:'#d0ecfa', hard:220, drop:'tile:26', hp:30, tool:0, slippery:true },
  [T.MARBLE]:    { name:'Mármol',  solid:true,  col:'#e8e4dc', top:'#f4f2ec', hard:420, drop:'tile:27', hp:55, tool:0 },
  [T.PINE]:      { name:'Pino',    solid:false, col:'#2a5a3a', hard:240, drop:'tile:4', hp:40, tool:0, background:true }, // árbol de fondo
  [T.RUIN_BRICK]:{ name:'Ladrillo en ruinas', solid:true, col:'#6a6a78', hard:340, drop:'tile:29', hp:48, tool:0 },
  [T.CITY_BRICK]:{ name:'Ladrillo urbano', solid:true, col:'#7a6448', hard:380, drop:'tile:30', hp:52, tool:0 },
  [T.GOLD_BRICK]:{ name:'Ladrillo dorado', solid:true, col:'#d8b850', hard:500, drop:'tile:31', hp:65, tool:0 },
  [T.CASTLE_BRICK]:{ name:'Sillería de castillo', solid:true, col:'#5a5a70', hard:600, drop:'tile:32', hp:75, tool:1 },
  [T.JUNGLE_TREE]:{ name:'Árbol tropical', solid:false, col:'#4a8a3a', hard:320, drop:'tile:4', hp:50, tool:0, background:true }, // árbol de fondo
  [T.VINE]:      { name:'Liana',   solid:false, col:'#3f8f34', hard:70, drop:'tile:16', hp:6, tool:0 },  // da fibra
  [T.SWAMP_TREE]:{ name:'Árbol del pantano', solid:false, col:'#4a5a34', hard:280, drop:'tile:4', hp:45, tool:0, background:true }, // árbol de fondo
  [T.PUDDLE]:    { name:'Charca',  solid:false, col:'#4a6a4a', hazard:0, hard:80, drop:'tile:2', hp:8, tool:0, swim:true, replaceable:true }, // agua viva: nadas al entrar
  [T.WATERFALL]: { name:'Cascada', solid:false, col:'#7ab8e0', hazard:0, hard:60, drop:null, hp:6, tool:0, waterfall:true, replaceable:true, swim:true }, // agua cayendo
  [T.WATER]:     { name:'Agua', solid:false, col:'#3a78c8', water:true, hard:Infinity, drop:null, hp:Infinity, tool:9, replaceable:true, swim:true }, // no se pica: fluye como en Terraria
  [T.BOSS_ALTAR]: { name:'Altar de invocación', solid:false, col:'#c8a0ff', hard:400, drop:null, hp:40, tool:0, altar:true, light:true }, // F5: invoca al jefe del bioma

  // --- F6.3: muebles para construir casas/refugios (estilo Terraria) ---
  [T.CHAIR]:      { name:'Silla',     solid:false, col:'#a8794a', furniture:'chair',   hard:60,  drop:'tile:40', hp:8,  tool:0, replaceable:false, interact:true },
  [T.PAINTING]:   { name:'Cuadro',    solid:false, col:'#c8a05a', furniture:'painting',hard:50,  drop:'tile:41', hp:7,  tool:0, replaceable:false, interact:true },
  [T.CANDELABRUM]:{ name:'Candelabro', solid:false, col:'#e8c060', furniture:'candle', light:true, hard:50, drop:'tile:42', hp:7, tool:0, replaceable:false, interact:true },
  [T.HOUSE_WALL]: { name:'Pared de casa', solid:true, col:'#d8c8a8', top:'#e8dcc0', wall:true, hard:150, drop:'tile:43', hp:22, tool:0 },
  [T.CHEST]:      { name:'Cofre',     solid:false, col:'#b8894a', furniture:'chest',   hard:80,  drop:'tile:44', hp:10, tool:0, replaceable:false, interact:true, chest:true },
};

// ---------------- BIOMAS ----------------
// (Fase 3) Los biomas viven en biomas.js — data-driven.
// Aquí solo quedan datos de tiles/items/recetas/enemigos.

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
    25: { name:'Nieve',   icon:'❄️', desc:'Fría y compacta.' },
    26: { name:'Hielo',   icon:'🧊', desc:'Resbaladizo. Cuidado al pisar.' },
    27: { name:'Mármol',  icon:'⬜', desc:'Piedra noble del Distrito Dorado.' },
    28: { name:'Pino',    icon:'🌲', desc:'Madera resinosa.' },
    29: { name:'Ladrillo en ruinas', icon:'🧱', desc:'Resto de un reino caído.' },
    30: { name:'Ladrillo urbano', icon:'🧱', desc:'De los barrios bajos.' },
    31: { name:'Ladrillo dorado', icon:'🟨', desc:'Ostentoso y sólido.' },
    32: { name:'Sillería de castillo', icon:'🏰', desc:'Piedra del Castillo de Valen.' },
    33: { name:'Árbol tropical', icon:'🌳', desc:'Madera densa de la jungla.' },
    34: { name:'Liana',   icon:'🌿', desc:'Fibrosa y flexible.' },
    35: { name:'Árbol del pantano', icon:'🪵', desc:'Húmedo y retorcido.' },
    36: { name:'Charca',  icon:'💧', desc:'Agua estancada de la ciénaga.' },
    37: { name:'Cascada', icon:'🌊', desc:'Agua cayendo del acantilado.' },
    40: { name:'Silla', icon:'🪑', rarity:'common', desc:'Un sitio donde descansar.' },
    41: { name:'Cuadro', icon:'🖼️', rarity:'common', desc:'Arte para las paredes de tu casa.' },
    42: { name:'Candelabro', icon:'🕯️', rarity:'common', desc:'Ilumina tu refugio.' },
    43: { name:'Pared de casa', icon:'🧱', rarity:'common', desc:'Pared de adobe para tu casa.' },
    44: { name:'Cofre', icon:'📦', rarity:'common', desc:'Guarda tus cosas dentro.' }
  },
  mat: {
    coal:    { name:'Carbón',      icon:'⚫', desc:'Combustible básico.' },
    rawIron: { name:'Hierro en bruto', icon:'🔗', desc:'Fundido del mineral.' },
    rawGold: { name:'Oro en bruto', icon:'🪙', desc:'Metal codiciado.' },
    gem:     { name:'Gema arcana', icon:'💎', rarity:'epic', desc:'Late con poder antiguo.' },
    fiber:   { name:'Fibra',       icon:'🌿', desc:'De hierbas silvestres.' },
    slime:   { name:'Gelatina',   icon:'🫧', desc:'Residuo elástico de limo.' },
    arrow:   { name:'Flecha',      icon:'🪶', desc:'Munición para el arco.' },
    // ---- narrativos (F4) ----
    carta_real:  { name:'Carta del Rey',   icon:'📜', rarity:'rare', desc:'Una misiva que el Consejo no quería que existiera. Huele a tinta y a traición.' },
    pase_mercado:{ name:'Pase de mercado', icon:'🎫', rarity:'rare', desc:'Robado a un mensajero del Consejo. Abre puertas en la Ciudad Dorada.' },
    rumor_carta: { name:'Rumor anotado',   icon:'📝', desc:'Un dato de Tobias. "El sello no era del Rey."' },
    flor_jungla: { name:'Flor de los dioses verdes', icon:'🌺', rarity:'rare', desc:'Solo crece en lo profundo de la jungla. Fenn la quiere.' },
    esquirla_legendaria: { name:'Esquirla del Monstruo', icon:'🦴', rarity:'legendary', desc:'Un fragmento de la bestia. Vibra con odio antiguo.' },
    esquirla_runa: { name:'Runa del Pacto', icon:'🔯', rarity:'epic', desc:'Una runa del ritual prohibido. Se oye un susurro al sostenerla.' },
  },
  tool: {
    // F6.3: tier explícito — sin él, tool.tier ?? 0 hacía que TODOS los picos
    // contaran como tier 0 y el pico de piedra no picara hierro/sillería (bug)
    wood_pick:   { name:'Pico de madera',  icon:'⛏️', rarity:'common', dmg:5,  speed:1.0, range:3.6, tier:0, desc:'Pica tierra, madera y roca.' },
    stone_pick:  { name:'Pico de piedra',  icon:'⛏️', rarity:'common', dmg:7,  speed:1.3, range:3.9, tier:1, desc:'Pica roca, hierro y ladrillos.' },
    iron_pick:   { name:'Pico de hierro',  icon:'⛏️', rarity:'rare', dmg:10, speed:1.7, range:4.2, tier:2, desc:'Pica oro y gemas rápido.' },
    steel_pick:  { name:'Pico de acero',   icon:'⛏️', rarity:'epic', dmg:16, speed:2.2, range:4.6, tier:3, desc:'Devora la roca.' },
    wood_sword:  { name:'Espada de madera', icon:'🗡️', rarity:'common', dmg:9,  kb:5, dur:60,  desc:'Mejor que las manos.' },
    stone_sword: { name:'Espada de piedra', icon:'🗡️', rarity:'common', dmg:14, kb:6, dur:90,  desc:'Con filo tallado.' },
    iron_sword:  { name:'Espada de hierro', icon:'⚔️', rarity:'rare', dmg:22, kb:7, dur:150, desc:'Arma de soldado.' },
    steel_sword: { name:'Espada de acero',  icon:'⚔️', rarity:'epic', dmg:32, kb:8, dur:220, desc:'La hoja de un príncipe.' },
    bow:         { name:'Arco',            icon:'🏹', rarity:'rare', dmg:11, ranged:true, desc:'Consume flechas del inventario.' },
    net:         { name:'Red de captura',  icon:'🥅', rarity:'common', capture:true, desc:'Captura animalitos con E para tu colección.' },
    kingslayer:  { name:'Espada del Reclamo', icon:'🗡️', rarity:'legendary', dmg:48, kb:9, dur:400, desc:'Forjada con la esquirla del Monstruo. La hoja que reclama coronas.' },
  },
  armor: {
    fiber_vest: { name:'Chaleco de fibra', icon:'🧥', rarity:'common', def:2, desc:'Abrigo humilde.' },
    leather_vest:{name:'Armadura de cuero', icon:'🧥', rarity:'common', def:4, desc:'Cuero curtido.' },
    iron_vest:  { name:'Coraza de hierro', icon:'🥼', rarity:'rare', def:7, desc:'Protección seria.' },
    kingsguard: { name:'Coraza del Reclamo', icon:'🛡️', rarity:'legendary', def:14, desc:'Armadura forjada para el heredero de Valen.' },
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
  { out:'tool:net', n:1, need:{ 'tile:5':2, 'mat:fiber':6 }, station:'craft', lvl:3 },
  { out:'mat:arrow', n:4, need:{ 'tile:4':1, 'tile:3':1, 'mat:fiber':1 }, station:'craft', lvl:4 },
  { out:'armor:leather_vest', n:1, need:{ 'mat:fiber':4, 'mat:slime':4 }, station:'craft', lvl:5 },
  { out:'tile:19', n:1, need:{ 'mat:rawIron':5, 'tile:3':3 }, station:'smelt', lvl:6 },
  { out:'mat:rawIron', n:1, need:{ 'tile:9':1 }, station:'smelt', lvl:1 },
  { out:'mat:rawGold', n:1, need:{ 'tile:10':1 }, station:'smelt', lvl:1 },
  { out:'tile:24', n:2, need:{ 'tile:7':2 }, station:'smelt', lvl:5 },              // vidrio
  // --- F6.3: muebles para construir casas ---
  { out:'tile:40', n:1, need:{ 'tile:6':4 },  station:'craft', lvl:1 },   // silla
  { out:'tile:41', n:1, need:{ 'tile:6':3, 'tile:7':1 }, station:'craft', lvl:1 },   // cuadro
  { out:'tile:42', n:1, need:{ 'tile:4':1, 'mat:coal':1 }, station:'craft', lvl:1 }, // candelabro
  { out:'tile:43', n:4, need:{ 'tile:2':2 },  station:'craft', lvl:1 },   // pared (x4)
  { out:'tile:44', n:1, need:{ 'tile:6':8, 'mat:rawIron':1 }, station:'craft', lvl:2 }, // cofre
  { out:'food:mushroom', n:1, need:{ 'tile:17':1 }, station:'smelt', lvl:1 },
  { out:'food:bread', n:1, need:{ 'mat:fiber':3, 'mat:slime':1 }, station:'smelt', lvl:3 },
  { out:'tool:iron_pick', n:1, need:{ 'mat:coal':4, 'mat:rawIron':6 }, station:'forge', lvl:7 },
  { out:'tool:iron_sword', n:1, need:{ 'mat:coal':3, 'mat:rawIron':5 }, station:'forge', lvl:7 },
  { out:'armor:iron_vest', n:1, need:{ 'mat:rawIron':8, 'mat:fiber':2 }, station:'forge', lvl:8 },
  { out:'power:heart_amulet', n:1, need:{ 'mat:gem':2, 'mat:rawGold':3 }, station:'forge', lvl:12 },
  // ---- legendarias (F4: se desbloquean en Acto IV, crafteo solo en yunque) ----
  { out:'tool:kingslayer', n:1, need:{ 'mat:esquirla_legendaria':1, 'mat:gem':3, 'mat:rawIron':10 }, station:'forge', lvl:45 },
  { out:'armor:kingsguard', n:1, need:{ 'mat:esquirla_runa':1, 'mat:rawIron':12, 'mat:rawGold':4 }, station:'forge', lvl:45 },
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
  // --- Fase 3: arquetipos reutilizados con estadísticas por bioma ---
  // Montaña
  goat:      { name:'Cabra salvaje', hp:40, dmg:12, speed:90, xp:20, coins:[3,7], color:'#c8bfa8', w:26, h:20, ai:'jumper', aggro:200, knockMul:1.1 },
  eagle:     { name:'Águila real',  hp:28, dmg:10, speed:85, xp:22, coins:[4,8], color:'#8a6a4a', w:26, h:16, ai:'flyer', aggro:260, knockMul:1 },
  // Nieve
  frost_wolf:{ name:'Lobo helado', hp:52, dmg:15, speed:100, xp:30, coins:[4,8], color:'#c8d8e8', w:28, h:20, ai:'runner', aggro:260, knockMul:1 },
  polar_bear:{ name:'Oso polar',   hp:110, dmg:22, speed:40, xp:55, coins:[8,14], color:'#e8f0f8', w:32, h:26, ai:'tank', aggro:180, knockMul:.3 },
  ice_specter:{ name:'Espectro de hielo', hp:44, dmg:16, speed:55, xp:38, coins:[6,10], color:'#9ad0f0', w:18, h:28, ai:'ranged', aggro:320, range:210, shootCd:1.4, knockMul:1, slow:true },
  // Ciudad pobre
  thug:      { name:'Ratero',      hp:38, dmg:11, speed:85, xp:24, coins:[5,11], color:'#6a5a6a', w:16, h:26, ai:'runner', aggro:230, knockMul:1 },
  big_thug:  { name:'Matón',       hp:90, dmg:18, speed:34, xp:40, coins:[8,15], color:'#8a5a4a', w:22, h:30, ai:'tank', aggro:180, knockMul:.4 },
  stray_dog: { name:'Perro callejero', hp:30, dmg:10, speed:95, xp:18, coins:[2,5], color:'#9a8878', w:26, h:18, ai:'runner', aggro:240, knockMul:1 },
  // Ciudad rica / castillo
  royal_guard:{ name:'Guardia real', hp:95, dmg:20, speed:30, xp:48, coins:[10,18], color:'#b89840', w:20, h:30, ai:'tank', aggro:190, knockMul:.4 },
  assassin:  { name:'Asesino',     hp:60, dmg:24, speed:130, xp:52, coins:[12,20], color:'#3a3a48', w:16, h:26, ai:'runner', aggro:300, knockMul:1 },
  court_mage:{ name:'Mago cortesano', hp:48, dmg:18, speed:50, xp:50, coins:[10,16], color:'#7a4ac9', w:16, h:26, ai:'ranged', aggro:340, range:230, shootCd:1.2, knockMul:1 },
  fallen_knight:{ name:'Caballero caído', hp:140, dmg:26, speed:36, xp:75, coins:[15,25], color:'#5a5a7a', w:22, h:30, ai:'tank', aggro:200, knockMul:.3 },
  royal_archer:{ name:'Arquero real', hp:70, dmg:20, speed:55, xp:60, coins:[12,20], color:'#7a6a3a', w:16, h:26, ai:'ranged', aggro:360, range:250, shootCd:1.1, knockMul:1 },
  // Jungla
  snake:     { name:'Serpiente',   hp:36, dmg:13, speed:70, xp:32, coins:[4,8], color:'#5a9a4a', w:24, h:12, ai:'patrol', aggro:200, poison:true, knockMul:1 },
  jaguar:    { name:'Jaguar',      hp:85, dmg:24, speed:120, xp:65, coins:[10,16], color:'#c8983a', w:32, h:18, ai:'runner', aggro:320, knockMul:1 },
  tribe_warrior:{ name:'Guerrero de la tribu', hp:75, dmg:19, speed:75, xp:58, coins:[8,14], color:'#a06a3a', w:18, h:28, ai:'jumper', aggro:250, knockMul:1 },
  // Pantano
  crocodile: { name:'Cocodrilo',   hp:100, dmg:23, speed:60, xp:60, coins:[10,16], color:'#4a7a3a', w:34, h:16, ai:'runner', aggro:230, knockMul:.5 },
  water_snake:{ name:'Serpiente de agua', hp:40, dmg:14, speed:65, xp:35, coins:[5,9], color:'#3a6a5a', w:26, h:12, ai:'patrol', aggro:210, poison:true, knockMul:1 },
  swamp_specter:{ name:'Espectro del pantano', hp:55, dmg:17, speed:45, xp:45, coins:[8,13], color:'#7a9a6a', w:18, h:28, ai:'ranged', aggro:300, range:200, shootCd:1.5, knockMul:1 },
  // Zona del jefe
  shadow:    { name:'Sombra legendaria', hp:130, dmg:28, speed:110, xp:120, coins:[30,50], color:'#2a1a3a', w:20, h:30, ai:'runner', aggro:400, knockMul:.8 },
  void_lord: { name:'Señor del vacío', hp:200, dmg:34, speed:60, xp:180, coins:[50,90], color:'#3a0a2a', w:26, h:34, ai:'tank', aggro:280, knockMul:.25 },
  final_guardian:{ name:'Guardián final', hp:260, dmg:30, speed:55, xp:150, coins:[40,70], color:'#8a1836', w:24, h:32, ai:'ranged', aggro:380, range:260, shootCd:0.9, knockMul:.4 },
  // --- Nocturnos (F4.5): solo salen de noche, arden al amanecer ---
  walker:    { name:'Caminante hueco', hp:40, dmg:12, speed:52, xp:20, coins:[4,9], color:'#5a6878', w:18, h:30, ai:'patrol', aggro:260, knockMul:1, nightOnly:true, burnsAtDawn:true },
  wisp:      { name:'Lamento', hp:24, dmg:9, speed:58, xp:16, coins:[3,7], color:'#9ad0e8', w:18, h:18, ai:'flyer', aggro:220, knockMul:1, nightOnly:true, burnsAtDawn:true, glow:true },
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
  // --- Fase 3 ---
  goat:      [ {key:'tile:3', p:.5, n:[1,2]}, {key:'mat:fiber', p:.3, n:[1,2]} ],
  eagle:     [ {key:'mat:fiber', p:.4, n:[1,2]}, {key:'food:berry', p:.2, n:[1,2]} ],
  frost_wolf:[ {key:'tile:26', p:.4, n:[1,2]}, {key:'mat:fiber', p:.4, n:[1,3]} ],
  polar_bear:[ {key:'tile:25', p:.6, n:[1,3]}, {key:'food:bread', p:.2, n:[1,1]}, {key:'mat:gem', p:.05, n:[1,1]} ],
  ice_specter:[ {key:'tile:26', p:.5, n:[1,2]}, {key:'mat:arrow', p:.3, n:[2,4]} ],
  thug:      [ {key:'mat:arrow', p:.4, n:[1,3]}, {key:'food:bread', p:.25, n:[1,1]}, {key:'mat:rawGold', p:.1, n:[1,1]} ],
  big_thug:  [ {key:'tile:30', p:.4, n:[1,2]}, {key:'food:bread', p:.3, n:[1,1]}, {key:'mat:rawGold', p:.15, n:[1,2]} ],
  stray_dog: [ {key:'mat:fiber', p:.4, n:[1,2]}, {key:'food:berry', p:.15, n:[1,1]} ],
  royal_guard:[ {key:'tile:27', p:.5, n:[1,2]}, {key:'mat:rawGold', p:.3, n:[1,2]}, {key:'mat:gem', p:.06, n:[1,1]} ],
  assassin:  [ {key:'mat:arrow', p:.6, n:[3,6]}, {key:'mat:rawGold', p:.3, n:[1,2]}, {key:'power:heart_amulet', p:.02, n:[1,1]} ],
  court_mage:[ {key:'mat:gem', p:.25, n:[1,1]}, {key:'tile:26', p:.3, n:[1,2]}, {key:'mat:rawGold', p:.3, n:[1,2]} ],
  fallen_knight:[ {key:'tile:32', p:.5, n:[1,2]}, {key:'mat:rawIron', p:.4, n:[1,3]}, {key:'mat:gem', p:.1, n:[1,1]} ],
  royal_archer:[ {key:'mat:arrow', p:.7, n:[4,8]}, {key:'mat:rawIron', p:.3, n:[1,2]} ],
  snake:     [ {key:'tile:16', p:.4, n:[1,2]}, {key:'mat:fiber', p:.3, n:[1,2]} ],
  jaguar:    [ {key:'food:cactus_fruit', p:.2, n:[1,2]}, {key:'mat:gem', p:.08, n:[1,1]}, {key:'mat:fiber', p:.4, n:[2,4]} ],
  tribe_warrior:[ {key:'tile:4', p:.5, n:[2,4]}, {key:'mat:arrow', p:.4, n:[2,5]}, {key:'mat:gem', p:.05, n:[1,1]} ],
  crocodile: [ {key:'tile:2', p:.6, n:[1,3]}, {key:'mat:fiber', p:.4, n:[2,4]}, {key:'mat:gem', p:.06, n:[1,1]} ],
  water_snake:[ {key:'tile:16', p:.4, n:[1,2]}, {key:'mat:slime', p:.3, n:[1,2]} ],
  swamp_specter:[ {key:'tile:16', p:.5, n:[1,3]}, {key:'mat:gem', p:.1, n:[1,1]} ],
  shadow:    [ {key:'mat:gem', p:.5, n:[1,3]}, {key:'mat:rawGold', p:.5, n:[2,4]} ],
  void_lord: [ {key:'mat:gem', p:.8, n:[2,5]}, {key:'power:heart_amulet', p:.1, n:[1,1]} ],
  final_guardian:[ {key:'mat:gem', p:.7, n:[3,6]}, {key:'mat:rawGold', p:.6, n:[3,6]}, {key:'power:heart_amulet', p:.08, n:[1,1]} ],
  // --- Nocturnos ---
  walker:    [ {key:'mat:coal', p:.5, n:[1,3]}, {key:'mat:fiber', p:.35, n:[1,2]}, {key:'mat:rawGold', p:.1, n:[1,1]} ],
  wisp:      [ {key:'mat:slime', p:.3, n:[1,2]}, {key:'mat:gem', p:.06, n:[1,1]} ],
};

// ---------------- JEFES (F5) ----------------
// Cada bioma clave tiene un altar que invoca a su jefe. Fases al 66% y 33% de vida.
// pattern: secuencia de movimientos del jefe · shots: proyectiles · summon: invoca esbirros
export const BOSS_DEF = {
  // ACTO I — el primer muro del exiliado (reino natal)
  ancestral_slime: {
    id:'ancestral_slime', name:'Limo Ancestral', act:1, biome:'reino_natal',
    hp:180, dmg:10, xp:120, coins:[20,40], w:52, h:40, color:'#5ab84a',
    minLevel:3,
    dayOnly:true,   // F6.3: el primer jefe (slime verde) SOLO se invoca de DÍA
    intro:'Un limo viejo como el bosque emerge del altar. El barro recuerda al rey.',
    patterns:[
      { at:1.0,  speed:30, jump:{cd:2.2, vy:-330}, shots:null },                         // hop pesado
      { at:0.66, speed:46, jump:{cd:1.6, vy:-380}, shots:{cd:2.8, n:3, spread:.35, spd:150, dmg:8, color:'#8ae86a'} }, // +escupitajo
      { at:0.33, speed:60, jump:{cd:1.1, vy:-420}, shots:{cd:1.9, n:5, spread:.55, spd:180, dmg:9, color:'#8ae86a'}, summon:{id:'slime', n:1, cd:8} }, // frenesí
    ],
    loot:[ {key:'mat:gem', p:1, n:[1,2]}, {key:'food:bread', p:1, n:[2,4]}, {key:'power:heart_amulet', p:.15, n:[1,1]} ],
    flag:'boss_slime_vencido',
  },
  // ACTO II — el guardián de las dunas (desierto)
  sand_stalker: {
    id:'sand_stalker', name:'Acechador de Arena', act:2, biome:'desierto',
    hp:420, dmg:16, xp:350, coins:[40,70], w:56, h:34, color:'#d8a84a',
    minLevel:12,
    intro:'La arena se agita. Algo con dientes de vidrio excavaba aquí antes que tú.',
    patterns:[
      { at:1.0,  speed:80, dash:{cd:2.6, spd:340, dist:200}, shots:null },
      { at:0.66, speed:105, dash:{cd:2.0, spd:400, dist:240}, shots:{cd:2.2, n:4, spread:.4, spd:200, dmg:10, color:'#e8cf8a'} },
      { at:0.33, speed:130, dash:{cd:1.4, spd:460, dist:280}, shots:{cd:1.6, n:6, spread:.6, spd:230, dmg:12, color:'#e8cf8a'}, summon:{id:'scorpion', n:2, cd:9} },
    ],
    loot:[ {key:'mat:gem', p:1, n:[2,3]}, {key:'food:cactus_fruit', p:1, n:[2,5]}, {key:'tool:steel_sword', p:.2, n:[1,1]} ],
    flag:'boss_arena_vencido',
  },
  // ACTO III — el rival del Consejo (reino castillo)
  fallen_champion: {
    id:'fallen_champion', name:'Campeón Caído', act:3, biome:'reino_castillo',
    hp:900, dmg:22, xp:900, coins:[80,140], w:40, h:52, color:'#8a93b8',
    minLevel:35,
    intro:'La armadura vacía se levanta. Fue el mejor caballero de tu padre. Ahora es del Consejo.',
    patterns:[
      { at:1.0,  speed:70, dash:{cd:3.0, spd:300, dist:220}, shots:null },
      { at:0.66, speed:90, dash:{cd:2.2, spd:360, dist:260}, shots:{cd:2.4, n:3, spread:.25, spd:240, dmg:14, color:'#b8c8ff'} },   // espadas espectrales
      { at:0.33, speed:120, dash:{cd:1.6, spd:420, dist:300}, shots:{cd:1.8, n:5, spread:.45, spd:270, dmg:16, color:'#b8c8ff'}, summon:{id:'royal_guard', n:1, cd:10} },
    ],
    loot:[ {key:'mat:gem', p:1, n:[3,5]}, {key:'mat:rawGold', p:1, n:[3,6]}, {key:'power:heart_amulet', p:.3, n:[1,1]} ],
    flag:'boss_campeon_vencido',
  },
  // ACTO IV — el heraldo del pacto (pantano); su esquirla forja el Kingslayer
  void_spawn: {
    id:'void_spawn', name:'Vástago del Vacío', act:4, biome:'pantano',
    hp:1800, dmg:28, xp:2200, coins:[150,240], w:60, h:56, color:'#4a2a6a',
    minLevel:60,
    intro:'El pacto tiene guardianes. Este fue concebido la noche en que mataron al rey.',
    patterns:[
      { at:1.0,  speed:60, jump:{cd:2.0, vy:-400}, shots:{cd:3.0, n:4, spread:.5, spd:210, dmg:16, color:'#c88aff'} },
      { at:0.66, speed:85, jump:{cd:1.5, vy:-450}, shots:{cd:2.2, n:6, spread:.7, spd:240, dmg:18, color:'#c88aff'}, summon:{id:'swamp_specter', n:1, cd:9} },
      { at:0.33, speed:110, jump:{cd:1.0, vy:-500}, shots:{cd:1.5, n:8, spread:.9, spd:270, dmg:20, color:'#c88aff'}, summon:{id:'water_snake', n:2, cd:7} },
    ],
    loot:[ {key:'mat:esquirla_legendaria', p:1, n:[1,1]}, {key:'mat:gem', p:1, n:[4,6]}, {key:'power:heart_amulet', p:.4, n:[1,1]} ],
    flag:'boss_vacio_vencido',
  },
  // ACTO V — EL MONSTRUO LEGENDARIO (zona jefe). 3 fases, final del juego.
  legendary_beast: {
    id:'legendary_beast', name:'El Monstruo Legendario', act:5, biome:'zona_jefe',
    hp:4200, dmg:34, xp:8000, coins:[500,800], w:88, h:72, color:'#8a1836',
    minLevel:90, final:true,
    intro:'Tres lunas te separaban de este momento. El monstruo que mató a tu padre te mira… y te reconoce.',
    patterns:[
      { at:1.0,  speed:75,  dash:{cd:2.4, spd:360, dist:280}, jump:{cd:3.2, vy:-430}, shots:{cd:2.6, n:5, spread:.5, spd:230, dmg:18, color:'#ff2a6a'} },
      { at:0.66, speed:100, dash:{cd:1.8, spd:420, dist:320}, jump:{cd:2.4, vy:-480}, shots:{cd:1.9, n:8, spread:.75, spd:260, dmg:22, color:'#ff2a6a'}, summon:{id:'shadow', n:1, cd:10} },
      { at:0.33, speed:135, dash:{cd:1.2, spd:480, dist:360}, jump:{cd:1.6, vy:-540}, shots:{cd:1.3, n:12, spread:1.0, spd:300, dmg:26, color:'#ff2a6a'}, summon:{id:'void_lord', n:1, cd:14} },
    ],
    loot:[ {key:'mat:esquirla_legendaria', p:1, n:[2,3]}, {key:'mat:gem', p:1, n:[6,10]}, {key:'power:heart_amulet', p:1, n:[1,1]} ],
    flag:'boss_final_vencido',
    ending:{ title:'LA CORONA', text:'El monstruo cae. La tierra deja de temblar por primera vez en tres lunas.\n\nCaminas entre las ruinas hasta el trono. El Consejo ya no está: sus edictos falsos ardieron con la verdad. Marin y el Anciano te miran sin miedo, como pedía tu padre.\n\nNo era tu trono por sangre. Lo era por cada noche sobrevivida, cada aliado ganado, cada verdad arrancada. Te coronas con las manos llenas de cicatrices.\n\nEl reino tiene de nuevo un rey. Uno que sabe lo que costó.' },
  },
};

// altar → jefe del bioma (para world.js)
export const ALTAR_BOSSES = {
  reino_natal:    'ancestral_slime',
  desierto:       'sand_stalker',
  reino_castillo: 'fallen_champion',
  pantano:        'void_spawn',
  zona_jefe:      'legendary_beast',
};

// (Fase 3) Los critters viven en critters.js — data-driven por arquetipo.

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
  net:    { f:600, slide:900, dur:.12, type:'sine', vol:.13 },
  capture:{ f:660, seq:[660,990,1320], dur:.09, type:'sine', vol:.18 },
  eat:    { f:350, seq:[300,380,320], dur:.07, type:'triangle', vol:.15 },
  error:  { f:180, slide:120, dur:.14, type:'square', vol:.12 },
  level:  { f:523, seq:[523,659,784,1046], dur:.1, type:'triangle', vol:.2 },
  ui:     { f:600, slide:640, dur:.05, type:'sine', vol:.1 },
  craft:  { f:392, seq:[392,494,587], dur:.09, type:'triangle', vol:.16 },
  // F6.2: gato mascota
  meow:   { f:820, slide:560, dur:.22, type:'sawtooth', vol:.12 },   // ¡miau!
  purr:   { f:120, slide:90,  dur:.5,  type:'triangle', vol:.1  },   // ronroneo
};

export const RARITY_COLORS = { common:'#cbbf9a', rare:'#7ab0d8', epic:'#b07ad8', legendary:'#e8b23a' };
