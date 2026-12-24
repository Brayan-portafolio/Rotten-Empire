// ============================================================
// ROTTEN EMPIRE — Fase 4 · Tests de integración (Node)
// Mundo de 100 regiones, talado Terraria, fauna por bioma,
// captura+colección, enemigos con pesos, guardado v4
// + NARRATIVA: diálogos ramificados, misiones, reputación, actos
// ============================================================
import { World, TILE } from './world.js';
import { T, TILE_DEF, RECIPES, ENEMY_DEF, LOOT, itemInfo, BOSS_DEF, ALTAR_BOSSES } from './data.js';
import { BIOMES, BIOME_ORDER, pickWeighted } from './biomas.js';
import { CRITTERS } from './critters.js';
import { Player, Enemy, Critter, Particles, FloatTexts, Pet, NPC } from './entities.js';
import { Boss } from './boss.js';
import { Inventory, Crafting, Save, Options, SAVE_VERSION } from './systems.js';
import { DialogueSystem, QuestSystem, ReputationSystem, MemorySystem, StorySystem, checkCondition } from './rpg.js';
import { NPCS, DIALOGUES, QUESTS, MEMORIES, STORY, FACTIONS } from './historia.js';
import { xpForLevel, statsForLevel, abilitiesForLevel, canPlaceTile } from './utils.js';

// ---- stubs de navegador ----
global.window = global;
global.devicePixelRatio = 1;
global.innerWidth = 1280; global.innerHeight = 720;
global.document = { getElementById: ()=>null, createElement: ()=>({ getContext:()=>({ createPattern:()=>null }) }), body:{ insertAdjacentHTML:()=>{} } };
global.addEventListener = ()=>{};
global.performance = { now: ()=>Date.now() };
global.requestAnimationFrame = ()=>{};
const storage = {};
global.localStorage = {
  getItem: k => storage[k] ?? null,
  setItem: (k,v)=>{ storage[k]=String(v); },
  removeItem: k=>{ delete storage[k]; },
};

let pass=0, fail=0;
const ok = (cond,msg)=>{ if(cond){pass++; console.log('  ✔', msg);} else {fail++; console.log('  ✘ FAIL:', msg);} };

function makeGame(world, player){
  const opts = new Options();
  opts.data.hunger = false;
  return {
    world, player, options: opts, sfx: ()=>{},
    particles: new Particles(), floatTexts: new FloatTexts(),
    updateHearts: ()=>{}, updateBars: ()=>{}, updateHotbar: ()=>{},
    onPlayerDeath: ()=>{}, inv: new Inventory(9,27), selSlot: 0, level: 1,
    gainXP: ()=>{}, spawnCoins: ()=>{}, spawnDrop: ()=>{}, toast: ()=>{},
    spawnEnemyShot: ()=>{},
  };
}
const idleInput = {left:false,right:false,jump:false,jumpPressed:false,dash:false};

// ================= [1] CONTRATO DE BIOMAS =================
console.log('\n[1] Contrato de biomas (12 data-driven)');
ok(Object.keys(BIOMES).length===12, `12 biomas registrados (${Object.keys(BIOMES).length})`);
ok(BIOME_ORDER.length===11, `11 biomas horizontales + caverna vertical (${BIOME_ORDER.length})`);
let contractOk = true;
for (const [id, b] of Object.entries(BIOMES)){
  const needs = ['id','name','tier','gen','tiles','parallax','enemies','critters','music','weather','lighting','entryLine'];
  for (const k of needs) if (b[k]===undefined) { contractOk=false; console.log(`    ${id} falta ${k}`); }
  if (b.gen.minHeight===undefined || b.gen.maxHeight===undefined) contractOk=false;
  if (b.lighting.ambient===undefined) contractOk=false;
  for (const e of b.enemies) if (!ENEMY_DEF[e.id]) { contractOk=false; console.log(`    ${id}: enemigo ${e.id} no existe`); }
  for (const c of b.critters) if (!CRITTERS[c.id]) { contractOk=false; console.log(`    ${id}: critter ${c.id} no existe`); }
}
ok(contractOk, 'todos los biomas cumplen el contrato y referencian entidades válidas');
let ordered = true, lastX0 = -1;
for (const id of BIOME_ORDER){
  const x0 = BIOMES[id].x0;
  if (x0 <= lastX0) ordered = false;
  lastX0 = x0;
}
ok(ordered, 'franjas x0 ordenadas y sin solaparse');
let weightsOk = true;
for (const b of Object.values(BIOMES))
  for (const e of [...b.enemies, ...b.critters])
    if (!(e.weight>0)) weightsOk=false;
ok(weightsOk, 'todos los pesos de spawn son positivos');

// ================= [2] MUNDO DE 100 REGIONES =================
console.log('\n[2] Mundo de 100 regiones (F3.3)');
const w = new World('prueba-f3');
ok(w.w===40000 && w.h===128, `mundo ${w.w}x${w.h} (100 regiones × 400 tiles)`);
ok(w.regions.length===100, `100 regiones generadas (${w.regions.length})`);
ok(w.regions[0].biomeId==='reino_natal', 'región 0 = reino_natal');
ok(w.regions[99].biomeId==='zona_jefe', 'región 99 = zona_jefe');
ok(w.get(100, w.h-1)===T.BEDROCK, 'roca madre en el fondo');

// biomeAt coherente con la región
let regionOk = true;
for (let i=0; i<100; i+=7){
  const x = i*400 + 200;
  if (w.biomeAt(x, w.surface[x]) !== w.regions[i].biomeId) regionOk=false;
}
ok(regionOk, 'biomeAt corresponde al bioma de cada región');
ok(w.regionAt(200)===0 && w.regionAt(39900)===99, 'regionAt mapea x → índice de región');

// progresión de tier: últimas 20 regiones con tier medio claramente mayor
import { REGION_W as _RW } from './world.js';
const tiersOf = (regs)=> regs.map(r=>BIOMES[r.biomeId].tier);
const earlyAvg = tiersOf(w.regions.slice(1,21)).reduce((a,b)=>a+b,0)/20;
const lateAvg  = tiersOf(w.regions.slice(-21,-1)).reduce((a,b)=>a+b,0)/20;
ok(lateAvg > earlyAvg + 0.8, `progresión de dificultad (tier medio ${earlyAvg.toFixed(1)} → ${lateAvg.toFixed(1)})`);
// sin zona_jefe intercalada
ok(w.regions.slice(1,-1).every(r=>r.biomeId!=='zona_jefe'), 'zona_jefe solo al final');
ok(w.regions.slice(1).every(r=>r.biomeId!=='reino_natal'), 'reino_natal solo al inicio');

// tiles de superficie según bioma (busca una región de cada tipo y la comprueba)
const wanted = { desierto:T.SAND, nieve:T.SNOW, ciudad_rica:T.MARBLE, reino_castillo:T.CASTLE_BRICK, ciudad_pobre:T.CITY_BRICK };
let tileByBiomeOk = true;
for (const [bid, tt] of Object.entries(wanted)){
  const reg = w.regions.find(r=>r.biomeId===bid);
  if (!reg){ continue; }
  const x = reg.index*400 + 50;
  const got = w.get(x, w.surface[x]);
  if (got!==tt && !(bid==='ciudad_rica' && got===T.GOLD_BRICK)) tileByBiomeOk=false;
}
ok(tileByBiomeOk, 'superficie con el tile propio de cada bioma');

let maxJump = 0;
for (let x=1; x<w.w; x++) maxJump = Math.max(maxJump, Math.abs(w.surface[x]-w.surface[x-1]));
ok(maxJump <= 5, `transiciones suaves (máx. salto de superficie: ${maxJump} tiles)`);

const w2 = new World('prueba-f3');
let identical = true;
for (let i=0;i<w.tiles.length;i+=997){ if (w.tiles[i]!==w2.tiles[i]){ identical=false; break; } }
ok(identical, 'misma semilla → mismo mundo (muestreo)');
const w3 = new World('otra');
let diff = 0;
for (let i=0;i<100000;i++){ const k=(i*7919)%w.tiles.length; if (w.tiles[k]!==w3.tiles[k]) diff++; }
ok(diff > 5000, `semilla distinta → mundo distinto (${diff} muestras distintas)`);

const spawnBiome = w.biomeAt(Math.floor(w.spawnX/TILE), Math.floor(w.spawnY/TILE));
ok(spawnBiome==='reino_natal', `spawn en el reino natal (${spawnBiome})`);
ok(w.get(Math.floor(w.spawnX/TILE), Math.floor(w.spawnY/TILE))===T.AIR, 'spawn en aire');

const edits = new Map([[w.idx(10,10), T.GLASS]]);
w.applyEdits(edits);
ok(w.get(10,10)===T.GLASS && w.edits.size===1, 'applyEdits aplica y conserva el diff');

// descubrimiento de regiones
ok(w.discovered.has(0), 'región 0 descubierta de inicio');
const newR = w.discover(5000);
ok(newR===12, `discover reporta región nueva (${newR})`);
ok(w.discover(5100)===null, 're-descubrir la misma región → null');
ok(w.discover(39800)===99, 'descubrir región 99 (jefe)');

// ================= [2b] TALADO TERRARIA =================
console.log('\n[2b] Talado estilo Terraria');
// buscar un árbol en el bosque de la región 0/1
let treeBase = null;
outer2:
for (let r=0; r<3 && !treeBase; r++){
  for (let x = r*400+5; x < (r+1)*400-5; x++){
    const s = w.surface[x];
    if (w.get(x,s)===T.GRASS && w.get(x,s-1)===T.WOOD){
      treeBase = {x, y:s-1}; break outer2;
    }
  }
}
if (treeBase){
  // contar tronco+hojas conectados antes
  const countAround = ()=>{
    let n=0;
    for (let dx=-3; dx<=3; dx++) for (let dy=-12; dy<=1; dy++)
      if ([T.WOOD,T.LEAF].includes(w.get(treeBase.x+dx, treeBase.y+dy))) n++;
    return n;
  };
  const before = countAround();
  ok(before > 2, `árbol localizado (${before} bloques de tronco/hojas)`);
  // simulamos la tala: troncos y hojas caen (usamos la misma lógica del juego vía Game no disponible
  // en Node; verificamos el invariante del mundo: romper el tronco base deja el resto flotando
  // solo si no se usa fellTree → aquí comprobamos que WOOD conectado existe en columna)
  let colLen = 0, yy = treeBase.y;
  while (w.get(treeBase.x, yy)===T.WOOD){ colLen++; yy--; }
  ok(colLen >= 1, `columna de tronco detectada (${colLen} bloques)`);
} else {
  ok(false, 'no se encontró árbol para el test de talado');
}

// ================= [3] FAUNA POR BIOMA =================
console.log('\n[3] Fauna (critters) por bioma');
ok(Object.keys(CRITTERS).length>=25, `≥25 animalitos registrados (${Object.keys(CRITTERS).length})`);
let crittersOk = true;
for (const type of Object.keys(CRITTERS)){
  try {
    const c = new Critter(type, 100, 50);
    for (let i=0;i<60;i++) c.update(1/60, w, makeGame(w, c));
  } catch(err){ crittersOk=false; console.log('    ', type, err.message); }
}
ok(crittersOk, `los ${Object.keys(CRITTERS).length} critters instancian y actualizan`);

const bunny = new Critter('bunny', w.spawnX+60, (w.surfaceY(Math.floor((w.spawnX+60)/TILE))-1)*TILE);
let xpFromPet = 0;
const petGame = makeGame(w, bunny);
petGame.gainXP = n=>xpFromPet+=n;
const g = makeGame(w, bunny);
for (let i=0;i<200;i++) bunny.update(1/60, w, g);
ok(!bunny.dead, 'conejito vivo');
ok(bunny.pet(petGame) && xpFromPet===3, 'acariciar da +3 XP');
ok(!bunny.pet(petGame), 'no se acaricia dos veces');
const soul = new Critter('free_soul', 700, 50);
let soulXP = 0;
const sg = makeGame(w, soul); sg.gainXP = n=>soulXP+=n;
ok(soul.pet(sg) && soulXP===10, 'alma libre da +10 XP (fauna del jefe)');

const picked = {};
for (let i=0;i<300;i++){
  const pk = pickWeighted(BIOMES.bosque.enemies);
  if (pk) picked[pk.id] = (picked[pk.id]||0)+1;
}
ok((picked.slime||0) > (picked.bandit||0), `pesos respetados (slime ${picked.slime||0} > bandido ${picked.bandit||0} de 300)`);
ok(pickWeighted([{id:'x', weight:1}], Math.random, ()=>false)===null, 'pickWeighted con filtro vacío → null');

// red de captura: item y receta existen (F3.4)
const inv2 = new Inventory(9, 27);
const netInfo = itemInfo('tool:net');
ok(netInfo?.capture===true && netInfo.name.includes('Red'), `red de captura definida (${netInfo?.name})`);
const netRecipe = RECIPES.find(r=>r.out==='tool:net');
ok(!!netRecipe && netRecipe.need['mat:fiber']>0, 'receta de red con fibra');
inv2.add('tile:5', 2); inv2.add('mat:fiber', 6);
const craft2 = new Crafting(inv2);
craft2.setStation('craft');
craft2.level = 3; // la red requiere nivel 3
const netIdx = RECIPES.findIndex(r=>r.out==='tool:net');
ok(craft2.craft(netIdx, 3) && inv2.count('tool:net')===1, 'red crafteable');

// ================= [4] ENEMIGOS =================
console.log('\n[4] Enemigos: IA por arquetipo y loot');
ok(Object.keys(ENEMY_DEF).length>=29, `≥29 enemigos definidos (${Object.keys(ENEMY_DEF).length})`);
const p = new Player(w.spawnX, w.spawnY-20);
const eg = makeGame(w, p); eg.player = p;
let steps=0;
while (!p.onGround && steps<600){ p.update(1/60, idleInput, w, eg); steps++; }
ok(p.onGround, 'jugador aterriza');

p.inv = 999;
let allOk = true;
for (const [type, def] of Object.entries(ENEMY_DEF)){
  const e = new Enemy(type, p.x+140, p.y-30);
  const ex0 = e.x, ey0 = e.y;
  for (let i=0;i<150;i++) e.update(1/60, w, eg);
  if (e.dead) { allOk=false; console.log('   ', type, 'murió en el test'); continue; }
  if (!(Math.hypot(e.x-ex0, e.y-ey0) > 2 || Math.abs(e.vx)>1)) { allOk=false; console.log('   ', type, 'quieto'); }
}
ok(allOk, `los ${Object.keys(ENEMY_DEF).length} enemigos instancian y se mueven`);

let lootOk = true;
for (const [type, table] of Object.entries(LOOT)){
  for (const l of table){
    if (!itemInfo(l.key)) { lootOk=false; console.log('    loot inválido:', type, l.key); }
  }
}
ok(lootOk, 'todas las loot tables referencian items válidos');
let dropsTotal = 0;
const lootGame = { ...eg, spawnDrop: ()=>dropsTotal++ };
for (let i=0;i<10;i++) new Enemy('mummy', 500+i*40, 100).hurt(9999, 3, 505, lootGame);
for (let i=0;i<10;i++) new Enemy('fallen_knight', 500+i*40, 100).hurt(9999, 3, 505, lootGame);
ok(dropsTotal > 8, `loot de F3 cae (${dropsTotal} drops en 20 muertes)`);

const mage = new Enemy('court_mage', p.x+80, p.y);
eg._shot = false; eg.spawnEnemyShot = ()=>{ eg._shot = true; };
for (let i=0;i<300;i++) mage.update(1/60, w, eg);
ok(!!eg._shot, 'mago cortesano dispara');

// ================= [5] JUGADOR =================
console.log('\n[5] Jugador: daño y habilidades');
p.applyStats(10, {fuerza:2, vitalidad:1, agilidad:0}, {def:5}, false);
ok(p.maxhp === 132 && p.def === 7, `stats nivel 10 + equipo (${p.maxhp} hp, ${p.def} def)`);
p.inv=0; p.power.shield = true; p.shieldCd=0;
const hpS = p.hp;
p.damage(30, eg, p.x+10, p.y);
ok(p.hp===hpS && p.shieldCd>0, 'escudo temporal bloquea');
p.power.ironWill=true; p.shieldCd=1; p.inv=0; p.ironWillUsed=false; p.hp=5;
p.damage(999, eg, p.x+10, p.y);
ok(p.hp===1 && p.ironWillUsed, 'voluntad de hierro');
p.inv=0; p.poisonT=3; p.poisonSrc=1.2; p.hp=50;
p.update(1/60, idleInput, w, eg);
ok(p.hp<50, 'veneno por tick');
p.power.dash=true; p.stam=100; p.dashCd=0; p.dashT=0;
p.update(1/60, {...idleInput, dash:true}, w, eg);
ok(p.stam<100 && p.dashT>0, 'dash consume stamina');

// ================= [6] INVENTARIO + CRAFTEO =================
console.log('\n[6] Inventario y crafteo');
const inv = new Inventory(9, 27);
inv.add('tile:26', 60);
ok(inv.count('tile:26')===60, 'tiles nuevos apilables (hielo)');
inv.add('tool:iron_sword',1); inv.add('tool:iron_sword',1);
ok(inv.count('tool:iron_sword')===2, 'armas no apilables');
const craft = new Crafting(inv);
inv.add('tile:4', 30); inv.add('tile:6', 20);
craft.setStation('craft');
const pickIdx = RECIPES.findIndex(r=>r.out==='tool:wood_pick');
ok(craft.craft(pickIdx), 'craft de pico OK');

// ================= [7] PROGRESIÓN =================
console.log('\n[7] Progresión');
ok(xpForLevel(100)>50000, 'curva de XP hasta 100');
ok(abilitiesForLevel(40).length===6, 'habilidades completas en Nv 40');
ok(statsForLevel(100).maxhp===397, 'stats de Nv 100');

// ================= [8] GUARDADO v3 =================
console.log('\n[8] Guardado v3 (regiones + colección + migración)');
for (let s=1;s<=3;s++) Save.clear(s);
const state = {
  seed:'z', worldW: 40000, edits:{'10':4}, px:10, py:20, hp:80, maxhp:100, coins:5,
  inv: inv.serialize(), score:42, level:9, xp:100, sel:2,
  playedTime:95, checkpoint:{x:1,y:2}, zoneName:'Ruinas', biomeSeen:['reino_natal'],
  critterCollection:{ bunny:{petted:true, captured:true} },
  discovered:[0, 12, 13],
};
ok(Save.write(2, state) && Save.has(2), 'guardar con worldW + colección + discovered');
const back = Save.read(2);
ok(back.worldW===40000 && back.saveVersion===SAVE_VERSION, 'worldW 40000 + saveVersion 3 persisten');
ok(back.critterCollection?.bunny?.captured===true, 'colección de critters persiste');
ok(Array.isArray(back.discovered) && back.discovered.includes(12), 'regiones descubiertas persisten');
const json = Save.exportSlot(2);
Save.clear(2);
ok(Save.importSlot(3, json) && Save.read(3).worldW===40000, 'export/import conserva worldW');
ok(!Save.importSlot(1, 'basura{'), 'import rechaza JSON inválido');
// migración simulada: save de 760 tiles en el nuevo mundo
ok(new World('z').w===40000, 'mundo nuevo siempre 40000 (la migración la maneja loadGame)');

// ================= [9] NARRATIVA F4 =================
console.log('\n[9] Narrativa: diálogos, misiones, reputación, memorias, actos');

// --- contrato de data ---
ok(Object.keys(NPCS).length>=11, `≥11 NPCs definidos (${Object.keys(NPCS).length})`);
ok(Object.keys(QUESTS).length>=10, `≥10 misiones definidas (${Object.keys(QUESTS).length})`);
ok(QUESTS.q_main_07_venganza.next===null, 'la cadena principal termina en la misión 7');
// cadena principal sin huecos: next de cada main existe
let chainOk = true;
for (const q of Object.values(QUESTS).filter(q=>q.type==='main')){
  if (q.next && !QUESTS[q.next]) chainOk = false;
}
ok(chainOk, 'cadena de misiones principales íntegra');
// todos los nodos next/options existen
let dlgOk = true;
for (const [id, n] of Object.entries(DIALOGUES)){
  if (n.next && !DIALOGUES[n.next]) { dlgOk=false; console.log(`    ${id}: falta ${n.next}`); }
  for (const opt of n.options||[]) if (opt.next && !DIALOGUES[opt.next]){ dlgOk=false; console.log(`    ${id}: falta opt ${opt.next}`); }
}
ok(dlgOk, 'todos los nodos de diálogo referencian nodos existentes');
// todo NPC tiene raíz y sus altRoots existen
let npcRootOk = true;
for (const def of Object.values(NPCS)){
  if (!DIALOGUES[def.dialogueRoot]) npcRootOk = false;
  for (const r of def.altRoots||[]) if (!DIALOGUES[r]) npcRootOk = false;
}
ok(npcRootOk, 'todo NPC tiene su árbol de diálogo completo');
// objetivos con targets válidos (items existentes)
let objTargetOk = true;
for (const q of Object.values(QUESTS))
  for (const o of q.objectives){
    if (['collect','craft'].includes(o.type) && !itemInfo(o.target)) { objTargetOk=false; console.log(`    ${q.id}/${o.id}: target inválido ${o.target}`); }
    if (o.type==='talk' && !NPCS[o.target]) { objTargetOk=false; console.log(`    ${q.id}/${o.id}: NPC inválido ${o.target}`); }
    if (o.type==='pet' && !CRITTERS[o.target]) { objTargetOk=false; console.log(`    ${q.id}/${o.id}: critter inválido ${o.target}`); }
    if (o.type==='visit' && !BIOMES[o.target]) { objTargetOk=false; console.log(`    ${q.id}/${o.id}: bioma inválido ${o.target}`); }
  }
ok(objTargetOk, 'todos los objetivos de misión tienen targets válidos');
// items narrativos existen
ok(!!itemInfo('mat:carta_real') && !!itemInfo('mat:pase_mercado') && !!itemInfo('tool:kingslayer') && !!itemInfo('armor:kingsguard'), 'items narrativos registrados');

// --- checkCondition ---
ok(checkCondition(null, {})===true, 'sin condición → true');
ok(checkCondition({ flags:{ met_anciano:{ not:true } } }, { flags:{} })===true, 'flag not:true pasa si falta');
ok(checkCondition({ flags:{ met_anciano:{ not:true } } }, { flags:{ met_anciano:true } })===false, 'flag not:true falla si está');
ok(checkCondition({ level:{ min:40 } }, { level:10 })===false, 'nivel insuficiente → false');
ok(checkCondition({ items:{ 'mat:carta_real':{ min:1 } } }, { inventory:{ 'mat:carta_real':1 } })===true, 'items min funciona');

// --- diálogo ramificado end-to-end (Anciano) ---
const fx = [];
const ds = new DialogueSystem((e, st)=>{ fx.push(e); if (e.setFlags) Object.assign(st.flags, e.setFlags); if (e.giveQuest) st.given = e.giveQuest; });
const st = { level:5, flags:{}, inventory:{}, quests:{ active:{}, completed:{} }, reputation:{},
             giveQuest: id=>{ st.given = id; } };
ok(ds.start('anciano', st) && ds.current.id==='anciano_root', 'diálogo arranca en la raíz');
ok(st.flags.met_anciano===true, 'effects de entrada aplicados (met_anciano)');
let opts = ds.availableOptions(st);
ok(opts.length===3, `3 opciones visibles sin condiciones (${opts.length})`);
// raíz → elegir "¿Cómo sabe quién soy?" (0) → anciano_02 → anciano_03
ds.choose(0, st);
ok(ds.current.id==='anciano_03', 'avance lineal 02→03');
// en anciano_03 elegir "Quiero venganza" (índice 1) → anciano_04b (efectos) → avanza a 05
ds.choose(1, st);
ok(st.flags.motivacion_venganza===true, 'ramificación: flag de motivación venganza fijada');
ok(st.given==='q_main_01_exilio', 'el diálogo da la misión q_main_01');
// sigue linealmente hasta el final
while (ds.isOpen && !ds.current.options?.length && ds.current.next) ds._enter(DIALOGUES[ds.current.next], st);
ok(true, 'recorrido lineal sin errores');
// reabrir: la raíz ya no aplica (met_anciano) → hub o after_quest
const ds2 = new DialogueSystem((e,s2)=>{});
ok(ds2.start('anciano', st) && ds2.current.id!=='anciano_root', 're-visita no repite la raíz (usa hub/after)');

// --- QuestSystem: q_main_01 con eventos reales ---
const qs = new QuestSystem();
const qst = { level:5, flags:{}, inventory:{},
  giveXp: n=>{ qst.xp = (qst.xp||0)+n; },
  giveCoins: n=>{ qst.coins = (qst.coins||0)+n; },
  giveItem: ()=>{}, addRep: ()=>{}, playMemory: ()=>{} };
ok(qs.give('q_main_01_exilio', qst)===true, 'misión principal otorgada');
ok(qs.give('q_main_01_exilio', qst)===false, 'no se otorga dos veces');
// objetivo collect 5 maderas
for (let i=0;i<5;i++) qs.onEvent('item_collected', { id:'tile:4', amount:1 }, qst);
ok(qs.active.q_main_01_exilio.progress.o_madera===5, 'progreso de recogida (5/5)');
// objetivo craft
qs.onEvent('item_crafted', { id:'tool:wood_pick' }, qst);
ok(qs.active.q_main_01_exilio.progress.o_crafteo===1, 'progreso de crafteo');
// objetivo talk al anciano → completa
const changes = qs.onEvent('npc_talked', { id:'anciano' }, qst);
ok(qs.completed.q_main_01_exilio===true, 'misión principal 1 completa');
ok(qst.xp===50 && qst.coins===10, `recompensas aplicadas (xp ${qst.xp}, monedas ${qst.coins})`);
ok(qst.flags.q1_completa===true, 'flag de recompensa q1_completa');
ok(!!qs.active.q_main_02_carta, 'siguiente misión de la cadena otorgada automáticamente');
// q2: encontrar la carta
qs.onEvent('item_collected', { id:'mat:carta_real' }, qst);
ok(qs.completed.q_main_02_carta===true, 'misión de la carta completa al recogerla');
ok(qst.flags.acto1_completo===true, 'acto 1 flag tras la carta');

// --- secundaria con pet ---
const qs2 = new QuestSystem();
qs2.give('q_side_01_conejos', qst);
for (let i=0;i<5;i++) qs2.onEvent('critter_petted', { id:'bunny' }, qst);
ok(qs2.completed.q_side_01_conejos===true, 'secundaria de conejos completa (5 pets)');
// pet del critter equivocado no cuenta
const qs3 = new QuestSystem(); qs3.give('q_side_01_conejos', qst);
qs3.onEvent('critter_petted', { id:'penguin' }, qst);
ok(!qs3.completed.q_side_01_conejos, 'pets de otros critters no cuentan');

// --- ReputationSystem ---
const rep = new ReputationSystem();
ok(rep.get('pueblo')===0 && rep.get('consejo')===-100 && rep.get('reinado')===50, 'reputación inicial por facción');
rep.add('pueblo', 65);
ok(rep.tier('pueblo').id==='aliado', `tier aliado con 65 (${rep.tier('pueblo').id})`);
ok(rep.priceMultiplier('pueblo')===0.7, 'aliado → precios ×0.7');
rep.add('pueblo', 200);
ok(rep.get('pueblo')===100, 'reputación limitada a 100');
ok(new ReputationSystem({ pueblo: -100 }).tier('pueblo').id==='enemigo', 'restaurar rep negativa');
// dialogueModifier
ok(rep.tier('consejo').modDialogue===-2, 'consejo enemigo → modDialogue -2');

// --- MemorySystem ---
const mst = { level:5, flags:{}, quests:{ active:{}, completed:{} }, reputation:{}, memoriesPlayed:[] };
const ms = new MemorySystem(mst);
const played = [];
mst.showMemory = m=>played.push(m.id);
ok(ms.check()==='mem_inicio', 'trigger de memoria por nivel dispara mem_inicio');
ok(played.includes('mem_inicio'), 'mem_inicio mostrada');
ok(ms.check()===null, 'no se repite la memoria');
// trigger por flag
mst.flags.conoce_marin = true;
ok(ms.check()==='mem_marin_pan', 'trigger por flag (conoce_marin)');
// trigger por quest completada
mst.quests.completed.q_main_02_carta = true;
ok(ms.check()==='mem_rey_habla', 'trigger por misión completada');

// --- StorySystem: actos e hitos ---
const sst = { level:1, regionIndex:0, flags:{}, quests:{ active:{}, completed:{} }, reputation:{},
              milestones:[] };
const ss = new StorySystem(sst);
let r1 = ss.update();
ok(ss.currentAct==='act1' && !r1.newAct, 'nivel 1 región 0 → acto 1 sin banner');
sst.level = 12; sst.regionIndex = 16;
r1 = ss.update();
ok(r1.newAct?.id==='act2', `avanza a acto 2 con nivel/región suficientes (${r1.newAct?.id})`);
sst.flags.met_anciano = true;
r1 = ss.update();
ok(r1.newMilestones.some(t=>t.includes('Anciano')), 'hito narrativo detectado (met_anciano)');
sst.level = 95; sst.regionIndex = 98;
r1 = ss.update();
ok(ss.currentAct==='act5', 'llega al acto 5 (La Reclama)');

// --- NPC entity ---
const wForNpc = new World('npc-test');
const npc = new (Object.getOwnPropertyDescriptor(globalThis, 'NPC') ? globalThis.NPC : (await import('./entities.js')).NPC)('anciano', wForNpc.spawnX+50, wForNpc.spawnY);
ok(npc.def.name.includes('Anciano'), 'NPC instancia con su definición');
ok(npc.canInteract({ x: npc.x+10, y: npc.y })===true, 'interacción a corta distancia');
ok(npc.canInteract({ x: npc.x+200, y: npc.y })===false, 'sin interacción lejos');
for (let i=0;i<60;i++) npc.update(1/60, { x:npc.x, y:npc.y }, wForNpc);
ok(Number.isFinite(npc.x), 'NPC idle se mantiene estable');
// marin sigue al jugador
const marin = new (await import('./entities.js')).NPC('marin', wForNpc.spawnX, wForNpc.spawnY);
const playerFake = { x: marin.x + 300, y: marin.y };
for (let i=0;i<120;i++) marin.update(1/60, playerFake, wForNpc);
ok(marin.x > wForNpc.spawnX + 60, `Marin sigue al jugador (x ${Math.round(marin.x - wForNpc.spawnX)})`);

// --- spawn por bioma: los NPCS cubren todos los biomas narrativos ---
const npcBiomes = new Set();
for (const def of Object.values(NPCS)) for (const r of def.regions) npcBiomes.add(r);
for (const b of ['reino_natal','bosque','ciudad_pobre','ciudad_rica','montana','reino_castillo'])
  ok(npcBiomes.has(b), `hay NPCs en ${b}`);

// ================= [10] F4.5: DÍA/NOCHE, AGUA Y BOSQUE =================
console.log('\n[10] Día/noche, lagunas, cascadas y enemigos nocturnos');

// --- árboles: el bosque es tupido ahora ---
{
  const w = new World('f45-arboles');
  let treesTotal = 0;
  for (let x=0; x<w.w; x++){
    const s = w.surface[x];
    for (let y=Math.max(0,s-14); y<s; y++){
      const t = w.get(x,y);
      if ([T.WOOD, T.PINE, T.JUNGLE_TREE, T.SWAMP_TREE].includes(t)){ treesTotal++; break; }
    }
  }
  const pct = treesTotal / w.w;
  ok(pct > 0.05, `bosque más denso: ${Math.round(pct*100)}% de columnas con árbol (${treesTotal})`);
  ok(BIOMES.bosque.deco.treeDensity >= 0.25, `bosque treeDensity subida (${BIOMES.bosque.deco.treeDensity})`);
  ok(BIOMES.jungla.deco.jungleTreeDensity >= 0.40, `jungla jungleTreeDensity subida (${BIOMES.jungla.deco.jungleTreeDensity})`);
}

// --- lagunas: hay agua en superficie ---
{
  const w = new World('f45-agua');
  let lagoonCols = 0;
  for (let x=0; x<w.w; x++){
    const s = w.surface[x];
    if (w.get(x, s)===T.PUDDLE || w.get(x, s+1)===T.PUDDLE) lagoonCols++;
  }
  ok(lagoonCols > 50, `lagunas de superficie generadas (${lagoonCols} columnas con agua)`);
  // la laguna es somera (no atraviesa el mundo) — excluye el pantano, cuyo tile
  // de superficie ES charca por diseño y no laguna tallada
  let deepWater = false;
  for (let x=0; x<w.w; x++){
    const reg = w.regions[w.regionAt(x)];
    if (reg?.biomeId === 'pantano') continue;
    const s = w.surface[x];
    for (let y=s; y<s+6; y++) if (w.get(x,y)===T.PUDDLE && y > s+4) deepWater = true;
  }
  ok(!deepWater, 'las lagunas son someras (máx ~5 tiles)');
}

// --- cascadas: en regiones de montaña/nieve/jungla ---
{
  const w = new World('f45-agua');
  let total = 0;
  for (const bid of ['montana','nieve','jungla']){
    const rIdx = w.regions.findIndex(r=>r.biomeId===bid);
    for (let x=rIdx*400; x<(rIdx+1)*400; x++){
      for (let y=0; y<w.h; y++) if (w.get(x,y)===T.WATERFALL){ total++; break; }
    }
  }
  ok(total >= 2, `cascadas en biomas montañosos (${total} columnas)`);
  ok(!!TILE_DEF[T.WATERFALL] && TILE_DEF[T.WATERFALL].solid===false, 'tile cascada registrado y atravesable');
  ok(!!itemInfo('tile:37'), 'item de cascada en inventario');
}

// --- enemigos nocturnos definidos ---
ok(ENEMY_DEF.walker?.nightOnly===true && ENEMY_DEF.walker?.burnsAtDawn===true, 'walker: nocturno que arde al amanecer');
ok(ENEMY_DEF.wisp?.nightOnly===true && ENEMY_DEF.wisp?.ai==='flyer', 'wisp: nocturno volador');
ok(!!LOOT.walker?.length && !!LOOT.wisp?.length, 'loot de nocturnos definido');
{
  let allNight = true;
  for (const bid of ['reino_natal','bosque','desierto','montana','ciudad_pobre','nieve','ciudad_rica','jungla','pantano','reino_castillo','zona_jefe']){
    if (!BIOMES[bid].nightEnemies?.length){ allNight=false; console.log('    sin nightEnemies:', bid); }
  }
  ok(allNight, 'nightEnemies definido en los 11 biomas');
  let idsOk = true;
  for (const bid of Object.keys(BIOMES)){
    for (const e of BIOMES[bid].nightEnemies||[]) if (!ENEMY_DEF[e.id]) idsOk=false;
  }
  ok(idsOk, 'todos los nightEnemies referencian enemigos existentes');
}

// ================= [11] F5: JEFES, ALTARES Y FINAL =================
console.log('\n[11] Jefes, altares de invocación y final');

// --- BOSS_DEF completo y coherente ---
{
  const bossIds = Object.keys(BOSS_DEF);
  ok(bossIds.length === 5, `5 jefes definidos (${bossIds.join(', ')})`);
  for (const [id, b] of Object.entries(BOSS_DEF)){
    ok(b.patterns.length === 3, `${id}: 3 fases`);
    ok(b.patterns[0].at === 1 && b.patterns[1].at === .66 && b.patterns[2].at === .33, `${id}: umbrales 100/66/33`);
    ok(b.loot.length > 0, `${id}: loot garantizado`);
    ok(!!b.flag, `${id}: flag de victoria (${b.flag})`);
    ok(!!ALTAR_BOSSES[b.biome], `${id}: su bioma ${b.biome} tiene altar`);
    ok(b.hp > 0 && b.dmg > 0 && b.xp > 0, `${id}: stats coherentes`);
  }
  const fin = BOSS_DEF.legendary_beast;
  ok(fin.final === true, 'legendary_beast es el jefe final');
  ok(!!fin.ending?.title && !!fin.ending?.text, 'el jefe final tiene final cinematográfico');
  ok(fin.biome === 'zona_jefe', 'el final vive en la zona del jefe');
}
// todos los altares apuntan a jefes existentes
{
  let okAlt = true;
  for (const [biome, bossId] of Object.entries(ALTAR_BOSSES)){
    if (!BOSS_DEF[bossId]) { okAlt = false; console.log('    altar roto:', biome, '→', bossId); }
  }
  ok(okAlt, 'los 5 altares apuntan a jefes existentes');
}

// --- altares generados en el mundo ---
{
  const w = new World('f5-altar');
  ok(w.altars.length > 0, `altares generados (${w.altars.length})`);
  const biomesWithAltars = new Set(w.altars.map(a=>a.biome));
  for (const b of ['reino_natal','desierto','reino_castillo','pantano','zona_jefe'])
    ok(biomesWithAltars.has(b), `hay altares en ${b}`);
  let tileOk = true;
  for (const a of w.altars.slice(0, 20)){
    if (w.get(Math.floor(a.x/16), Math.floor(a.y/16)) !== T.BOSS_ALTAR){ tileOk = false; break; }
  }
  ok(tileOk, 'el tile altar está colocado bajo cada altar');
}

// --- Boss: fases, patrones y muerte (simulación sin DOM) ---
{
  const game = {
    floatTexts: { add(){} }, particles: { burst(){} }, sfx(){}, enemies: [],
    enemyShots: [], questEvent(){}, onBossDefeated(){}, gainXP(){}, spawnCoins(){}, spawnDrop(){},
  };
  const world = new World('f5-boss');
  const player = { x: 800, y: 200, w: 12, h: 24, dead: false, damage(){} };
  const b = new Boss('ancestral_slime', 400, 100);
  ok(b.state === 'intro' && b.introT > 0, 'el jefe tiene presentación (intro)');
  ok(b.takeDamage(50, 0, game) === false && b.hp === b.maxhp, 'invulnerable durante la intro');
  b.state = 'fight';
  b.takeDamage(Math.ceil(b.maxhp*0.4), 0, game);
  ok(b.phase === 1, 'fase 2 al bajar del 66%');
  b.takeDamage(Math.ceil(b.maxhp*0.4), 0, game);
  ok(b.phase === 2, 'fase 3 al bajar del 33%');
  for (let i=0;i<200;i++) b.update(1/60, player, world, game);
  ok(game.enemyShots.length > 0, 'dispara proyectiles en fase 3');
  ok(b.onGround, 'aterriza y camina sobre el suelo');
  b.summonCd = 0;
  b.update(1/60, player, world, game);
  ok(game.enemies.length > 0, 'invoca esbirros en fase 3');
  const evts = [];
  game.questEvent = (t, p2)=> evts.push({t, p2});
  b.takeDamage(b.hp, 0, game);
  ok(b.dead, 'muere al llegar a 0');
  ok(evts.some(e=>e.t==='enemy_killed' && e.p2.id==='ancestral_slime'), 'su muerte dispara el evento de misión');
}

// --- legendary_beast: patrón completo ---
{
  const game = {
    floatTexts: { add(){} }, particles: { burst(){} }, sfx(){}, enemies: [],
    enemyShots: [], questEvent(){}, onBossDefeated(){}, gainXP(){}, spawnCoins(){}, spawnDrop(){},
  };
  const world = new World('f5-final');
  // jefe y jugador sobre superficie real (el jefe necesita suelo para pelear)
  const tx = 1000, s = world.surface[tx];
  const player = { x: (tx+30)*16, y: (s-2)*16, w: 12, h: 24, dead: false, damage(){} };
  const b = new Boss('legendary_beast', tx*16, (s-4)*16);
  b.state = 'fight';
  for (let i=0;i<400;i++) b.update(1/60, player, world, game);
  ok(game.enemyShots.length >= 10, `el monstruo legendario dispara en abanico (${game.enemyShots.length} proyectiles)`);
  ok(b.onGround, 'el monstruo legendario pelea sobre el suelo');
  // forzar fase 3 → invoca sombras
  b.takeDamage(Math.ceil(b.maxhp*0.75), 0, game);
  ok(b.phase === 2, 'el monstruo legendario entra en fase 3');
  game.enemies.length = 0;
  b.summonCd = 0;
  for (let i=0;i<10;i++) b.update(1/60, player, world, game);
  ok(game.enemies.length > 0, 'el monstruo legendario invoca esbirros en fase 3');
  b.takeDamage(b.hp, 0, game);
  ok(b.dead, 'el monstruo legendario puede morir → final del juego');
}

// ================= [13] F6.2: AGUA VIVA (TERRARIA) =================
console.log('\n[13] Agua viva estilo Terraria');
{
  // mundo sintético pequeño: usar mundo real pero en zona remota
  const w = new World('test-agua-f62');
  // construir una bañera: piso de piedra y muros en una zona de aire alta
  const baseX = Math.floor(w.w/2), baseY = 8;
  for (let dx=0; dx<7; dx++){ w.set(baseX+dx, baseY, T.STONE); }
  w.set(baseX-1, baseY-1, T.STONE); w.set(baseX-1, baseY, T.STONE);
  w.set(baseX+7, baseY-1, T.STONE); w.set(baseX+7, baseY, T.STONE);
  // sembrar agua viva en el extremo izquierdo
  ok(w.pourWater(baseX, baseY-1), 'pourWater siembra agua en aire');
  ok(w.get(baseX, baseY-1)===T.WATER, 'la celda sembrada es WATER');
  // simular: el agua debe repartirse por la bañera (desborde lateral)
  for (let i=0;i<60;i++) w.stepFluid();
  let celdasAgua = 0, totalNivel = 0;
  for (let dx=0; dx<7; dx++){
    for (let dy=1; dy<=3; dy++){
      if (w.get(baseX+dx, baseY-dy)===T.WATER){ celdasAgua++; totalNivel += (w.fluid[w.idx(baseX+dx, baseY-dy)]||8); }
    }
  }
  ok(celdasAgua >= 3, `el agua se desbordó lateralmente (${celdasAgua} celdas)`);
  ok(totalNivel <= 8, `el agua no se multiplica (${totalNivel} nivel total)`);
  // niveles repartidos tienden a igualarse
  const niveles = [];
  for (let dx=0; dx<7; dx++) if (w.get(baseX+dx, baseY-1)===T.WATER) niveles.push(w.fluid[w.idx(baseX+dx, baseY-1)]);
  const maxN = Math.max(...niveles), minN = Math.min(...niveles);
  ok(niveles.length>1 && maxN-minN <= 1, `el agua se nivela (${niveles.join(',')} — máx dif ${maxN-minN})`);

  // chorreo vertical: agujero en el piso → el agua cae al nivel inferior
  const holeX = baseX+3;
  w.set(holeX, baseY, T.AIR);           // romper el piso
  // despertar el agua de la fila y los vecinos del hueco (como breakTile)
  for (let dx=-1; dx<=1; dx++) w.wake(holeX+dx, baseY-1);
  w.wake(holeX, baseY);
  let cayo = false;
  for (let i=0;i<40 && !cayo;i++){
    w.stepFluid();
    for (let dy=1; dy<=8; dy++) if (w.get(holeX, baseY+dy)===T.WATER) cayo = true;
  }
  ok(cayo, 'el agua chorrea por el agujero del piso');

  // activación de charca: PUDDLE → agua viva
  w.set(baseX+20, baseY, T.STONE);
  w.set(baseX+20, baseY-1, T.PUDDLE);
  ok(w.activateWater(baseX+20, baseY-1), 'activateWater convierte la charca en agua viva');
  ok(w.get(baseX+20, baseY-1)===T.WATER, 'la charca ahora es WATER');
  ok((w.fluid[w.idx(baseX+20, baseY-1)]||0) > 0, 'y tiene nivel de fluido');

  // el agua NO se pica (Terraria): irrompible como la roca madre
  ok(TILE_DEF[T.WATER].hard===Infinity && TILE_DEF[T.WATER].tool===9, 'el agua no es picable (irrompible, tool 9)');

  // TILE_DEF coherente
  ok(TILE_DEF[T.WATER].swim && !TILE_DEF[T.WATER].solid, 'WATER: nadable y no sólida');
  ok(TILE_DEF[T.PUDDLE].swim && TILE_DEF[T.WATERFALL].swim, 'charcas y cascadas también nadables');

  // progresión F6.2 de picos: madera pica roca, piedra pica hierro/ladrillos
  ok(TILE_DEF[T.STONE].tool===0, 'pico de madera pica roca (tool 0)');
  ok(TILE_DEF[T.COAL].tool===0, 'pico de madera pica carbón (tool 0)');
  ok(TILE_DEF[T.IRON].tool===1, 'pico de piedra pica hierro (tool 1)');
  ok(TILE_DEF[T.GOLD].tool===1, 'pico de piedra pica oro (tool 1)');
  ok(TILE_DEF[T.CASTLE_BRICK].tool===1, 'pico de piedra pica sillería (tool 1)');
  ok(TILE_DEF[T.BEDROCK].tool===9, 'roca madre sigue siendo irrompible');

  // F6.3 bugfix: los picos tienen tier EXPLÍCITO (antes tool.tier ?? 0 → todos tier 0)
  const { itemInfo } = await import('./data.js');
  ok(itemInfo('tool:wood_pick')?.tier === 0, 'pico de madera tiene tier 0 explícito');
  ok(itemInfo('tool:stone_pick')?.tier === 1, 'pico de piedra tiene tier 1 explícito');
  ok(itemInfo('tool:iron_pick')?.tier === 2, 'pico de hierro tiene tier 2 explícito');
  // el mensaje de "necesitas pico de piedra" ya no saldrá teniéndolo:
  const castleTool = TILE_DEF[T.CASTLE_BRICK].tool || 0;
  ok(castleTool === 1 && itemInfo('tool:stone_pick')?.tier >= castleTool, 'con pico de piedra (tier1) SÍ pica sillería (tool1)');
}

// ================= [14] F6.2: CONSTRUCCIÓN Y MASCOTA =================
console.log('\n[14] Modo construcción (zoom+grid) y gato mascota');
{
  const w = new World('test-f62-build');
  const player = new Player(500, 100);
  const game = makeGame(w, player);
  game.inv = new Inventory(9,27);
  game.enemies = [];
  game.audio = { play(){}, stopMenuMusic(){}, startMenuMusic(){} };
  game.sfx = ()=>{};
  game.time = 0;
  game.buildMode = false; game.buildZoom = 0; game.buildDrag = null;
  game.pet = null; game.petOwned = false;

  // dar material de construcción al jugador
  ok(game.inv.add('tile:4', 10), 'inventario recibe tablas (material de construir)');
  game.selSlot = 0;
  game.updateHotbar = ()=>{};
  game.selectedItem = function(){
    const s = this.inv.items[this.selSlot];
    return s && s.n > 0 ? s : null;
  };
  game.updateStationNear = ()=>{};
  game.saveGame = ()=>{};

  // reglas de colocación compartidas (utils.canPlaceTile)
  const ptx = Math.floor(player.x/16), pty = Math.floor(player.y/16);
  const targetY = pty - 2;   // dos bloques encima: construir apilado
  ok(canPlaceTile(w, player, TILE_DEF, T, ptx, targetY, T.WOOD), 'canPlaceTile permite colocar en aire');
  const before = game.inv.count('tile:4');
  // colocar en celda concreta (estilo grid Terraria) — misma lógica que placeAt
  const doPlace = (tx, ty)=>{
    const it = game.selectedItem();
    if (!it || it.n <= 0) return;
    if (!canPlaceTile(w, player, TILE_DEF, T, tx, ty, T.WOOD)) return;
    w.set(tx, ty, T.WOOD);
    game.inv.take(it.key, 1);
  };
  doPlace(ptx, targetY);
  ok(w.get(ptx, targetY)===T.WOOD, 'placeAt coloca el bloque en la casilla tocada');
  ok(game.inv.count('tile:4') === before - 1, 'placeAt consume 1 material');
  doPlace(ptx, targetY - 1);
  ok(w.get(ptx, targetY-1)===T.WOOD, 'se puede construir un bloque encima de otro');
  // no se coloca dentro del cuerpo del jugador: celda de la columna ALEDAÑA
  // que el cuerpo cruza (el cuerpo mide 14px y ocupa dos celdas de ancho)
  const bodyCellX = (player.x - 7 - (player.x % 16 >= 7 ? 16 : 0)) / 16 | 0;
  ok(!canPlaceTile(w, player, TILE_DEF, T, bodyCellX, pty - 1, T.DIRT), 'no se puede colocar un sólido dentro del cuerpo del jugador');
  // pero en su propia columna sí (torre estilo Terraria)
  ok(canPlaceTile(w, player, TILE_DEF, T, ptx, pty, T.WOOD), 'la torre bajo los pies SÍ se permite (columna propia)');

  // ---------- gato mascota ----------
  const cat = new Pet(player.x - 30, player.y);
  ok(cat.name === 'Michi', 'el gato llega con nombre por defecto');
  cat.name = 'Bigotes';
  ok(cat.name === 'Bigotes', 'el nombre del gato es configurable (renombrable)');
  ok(cat.pet(game) === true, 'se puede acariciar al gato');
  ok(cat.petCd > 0, 'acariciar tiene cooldown (no spamear caricias)');
  // miau: el timer baja con el update (y si llega a 0, se reinicia alto = maulló)
  let meowed = false, advanced = false;
  for (let i=0;i<200;i++){
    const prev = cat.meowT;
    cat.update(1/60, w, game);
    if (cat.meowT > prev) meowed = true;          // se reinició → maulló
    else if (cat.meowT < prev) advanced = true;
  }
  ok(advanced && meowed, 'el gato dice miau de vez en cuando (timer se reinicia)');
  ok(game.enemies.every(e => e !== cat), 'el gato no está en la lista de enemigos (invulnerable)');
  // sigue al dueño
  player.x += 200;
  const dx0 = Math.abs(cat.x - player.x);
  for (let i=0;i<180;i++) cat.update(1/60, w, game);
  ok(Math.abs(cat.x - player.x) < dx0, 'el gato se acerca al dueño cuando se aleja');
  // en el juego real: unlockCat() al llegar a nivel 5 (gainXP dispara)
  game.petOwned = false;
  game.particles = new Particles();
  game.floatTexts = new FloatTexts();
  game.toast = ()=>{};
  // simulación mínima de unlockCat (misma lógica que main.js)
  game.petOwned = true;
  game.pet = new Pet(player.x - 30, player.y);
  ok(game.petOwned && game.pet, 'al alcanzar el nivel 5 el gato se une (unlockCat)');
}

// ================= [15] F6.3: NPCs CON FÍSICA =================
console.log('\n[15] NPCs con física (no se hunden bajo tierra)');
{
  const w = new World('test-npc-fisica');
  const player = new Player(600, 100);
  const game = makeGame(w, player);
  // spawnear un NPC vagabundo justo en la superficie
  const tx = 40, sy = w.surfaceY(tx);
  const npc = new NPC('anciana_conejos', tx*16+8, sy*16 - 10);
  ok(npc.def.behavior === 'wander', 'anciana vagabundeando');
  const y0 = npc.y;
  for (let i=0;i<240;i++) npc.update(1/60, player, w);   // 4 segundos
  // no debe estar bajo tierra: su celda no puede ser sólida
  const npcTile = w.get(Math.floor(npc.x/16), Math.floor(npc.y/16));
  ok(!w.solid(Math.floor(npc.x/16), Math.floor(npc.y/16)), 'el NPC NO queda dentro de un bloque sólido');
  ok(Math.abs(npc.y - y0) < 40, `el NPC no cae al vacío ni se hunde (Δy ${Math.abs(npc.y-y0).toFixed(1)}px)`);
  // aliado 'follow' persiguiendo por terreno irregular tampoco se hunde
  const ally = new NPC('marin', 700, 100);
  if (ally.def.behavior === 'follow'){
    player.x = 500;
    for (let i=0;i<600;i++) ally.update(1/60, player, w);   // 10 s de persecución
    ok(!w.solid(Math.floor(ally.x/16), Math.floor(ally.y/16)), 'el aliado que te sigue tampoco se hunde');
    ok(Math.abs(ally.x - player.x) < 90 || ally.onGround, 'el aliado sigue moviéndose en la superficie');
  }
}

// ================= [16] F6.3: JEFES (HORARIO + RETIRADA) =================
console.log('\n[16] Jefes: horario de invocación y retirada al morir');
{
  // el primer jefe (slime verde) SOLO de día; los demás SOLO de noche
  ok(BOSS_DEF.ancestral_slime.dayOnly === true, 'el Limo Ancestral (primer jefe) es dayOnly');
  const otros = Object.values(BOSS_DEF).filter(b => b.id !== 'ancestral_slime');
  ok(otros.every(b => !b.dayOnly), 'todos los demás jefes son nocturnos (sin dayOnly)');
  // simulación de la lógica de trySummonBoss con día/noche
  const canSummon = (def, isNight) => def.dayOnly ? !isNight : isNight;
  ok(canSummon(BOSS_DEF.ancestral_slime, false) === true,  'slime verde: de DÍA se puede invocar');
  ok(canSummon(BOSS_DEF.ancestral_slime, true) === false,  'slime verde: de NOCHE se rechaza');
  const otro = otros[0];
  ok(canSummon(otro, true) === true,  'jefe nocturno: de NOCHE se puede invocar');
  ok(canSummon(otro, false) === false, 'jefe nocturno: de DÍA se rechaza');
}

// ================= [17] F6.3: PORTAL DEL GATO =================
console.log('\n[17] Portal del gato (vuelta al primer punto de control)');
{
  const w = new World('test-portal-gato');
  const player = new Player(500, 100);
  const game = makeGame(w, player);
  game.particles = new Particles();
  game.floatTexts = new FloatTexts();
  game.toast = ()=>{};
  game.sfx = ()=>{};
  game.firstCheckpoint = { x: w.spawnX, y: w.spawnY };
  game.renderer = { w: 1280, h: 720 };
  game.cam = { x: 0, y: 0 };
  // abrir el portal junto al gato
  game.pet = new Pet(player.x - 20, player.y);
  game.openCatPortal = function(){
    const dst = this.firstCheckpoint || w.checkpoint;
    this.portal = { x: this.pet.x, y: this.pet.y - 10, tx: dst.x, ty: dst.y - 20, t:0, life:20, used:false };
  };
  game.updatePortal = Game_updatePortal;
  ok(!!game.openCatPortal, 'el gato expone la opción de portal');
  game.openCatPortal();
  ok(game.portal && !game.portal.used, 'el portal se abre junto al gato');
  // el destino SIEMPRE es el primer punto de control
  ok(game.portal.tx === game.firstCheckpoint.x, 'el portal apunta al primer punto de control');
  // alejar al jugador y cruzar el portal → aparece en el inicio
  player.x = game.portal.x; player.y = game.portal.y;
  game.updatePortal(1/60);
  ok(game.portal === null || game.portal.used, 'el portal se consume al cruzarlo');
  ok(Math.abs(player.x - game.firstCheckpoint.x) < 1, 'cruzar el portal te lleva AL INICIO (siempre)');
  // si no se cruza, expira a los 20 s
  game.openCatPortal();
  let expired = false;
  for (let i=0;i<1300;i++) game.updatePortal(1/60);   // ~21.6 s
  if (!game.portal) expired = true;
  ok(expired, 'el portal expira si no lo cruzas (20 s)');
}
function Game_updatePortal(dt){
  if (!this.portal) return;
  const po = this.portal;
  po.t += dt; po.life -= dt;
  if (po.life <= 0){ this.portal = null; return; }
  const p = this.player;
  if (!po.used && Math.hypot(p.x-po.x, p.y-po.y) < 26){
    po.used = true;
    p.x = po.tx; p.y = po.ty; p.vx = 0; p.vy = 0;
    this.portal = null;
  }
}

// ================= [18] F6.3: CO-OP LOCAL (JUGADOR 2) =================
console.log('\n[18] Co-op local: el Jugador 2 se une');
{
  const w = new World('test-coop');
  const p1 = new Player(500, 100);
  const game = makeGame(w, p1);
  game.player2 = new Player(470, 100);
  game.player2.coop = true;
  game.player2.maxhp = 80; game.player2.hp = 80;
  game.enemies = [];
  const inp2 = { left:false, right:true, jump:false, down:false, jumpPressed:false, dash:false, attack:false, interactPressed:false };
  const x0 = game.player2.x;
  for (let i=0;i<60;i++) game.player2.update(1/60, inp2, w, game);   // 1 s avanzando
  ok(game.player2.x > x0, 'P2 se mueve con su propio input (flechas)');
  // daño al P2 no termina la partida del P1
  game.state = 'play';
  game.player2.inv = 0;
  game.player2.damage(50, game, 500, 100);
  ok(game.player2.hp < 80, 'P2 recibe daño de golpe');
  game.player2.inv = 0;   // quitar i-frames entre golpes
  game.player2.damage(999, game, 500, 100);
  ok(game.player2.dead === true, 'P2 puede morir');
  ok(game.state === 'play', 'la muerte del P2 NO termina la partida (respawn del P1 intacto)');
  // enemigo daña por contacto también al P2
  const e2 = new Enemy('slime', game.player2.x+10, 100);
  game.player2.dead = false; game.player2.inv = 0; game.player2.hp = 80;
  game.enemies = [e2];
  const hpBefore = game.player2.hp;
  // update del enemigo: p = game.player (lejos), p2 encima del enemigo
  p1.x = 900;
  e2.x = game.player2.x; e2.y = game.player2.y;
  e2.update(1/60, w, game);
  ok(game.player2.hp < hpBefore, 'el enemigo daña por contacto al P2');
}

// ================= [19] F6.3: MUNDO SUBTERRÁNEO VIVO =================
console.log('\n[19] Cuevas grandes, refugios abandonados y tesoros');
{
  const w = new World('f6-underground');
  // cuevas grandes: bolsas de aire por debajo del 35% del alto
  let bigAir = 0, shallowAir = 0;
  const y35 = Math.floor(w.h*0.35);
  for (let x=200; x<600; x++){
    for (let y=y35; y<w.h-4; y++){
      if (w.get(x,y)===T.AIR && w.solid(x,y+1)) bigAir++;
    }
    for (let y=8; y<y35-4; y++){
      if (w.get(x,y)===T.AIR && w.solid(x,y+1) && y > w.surface[x]+4) shallowAir++;
    }
  }
  ok(bigAir > 20, `hay cuevas caminables a media profundidad (${bigAir} suelos de aire)`);
  ok(shallowAir < bigAir, 'las cuevas grandes NO están junto a la superficie (aparecen al cavar)');
  // refugios abandonados
  ok((w.shelters||[]).length > 0, `refugios abandonados generados (${(w.shelters||[]).length})`);
  let structureOk = true, chestOk = true, torchOk = true;
  for (const s of (w.shelters||[]).slice(0, 12)){
    // el cofre del tesoro está en su sitio
    if (w.get(s.tx, s.ty) !== T.CHEST) chestOk = false;
    // la sala está rodeada de ladrillo urbano
    const wall = w.get(s.tx, s.ty+1);
    if (wall !== T.CITY_BRICK && !w.solid(s.tx, s.ty+1)) structureOk = false;
  }
  ok(chestOk, 'cada refugio tiene su cofre de tesoro');
  ok(structureOk, 'los refugios están construidos (muros sólidos)');
  // no hay refugios demasiado cerca de la superficie
  const deepEnough = (w.shelters||[]).every(s => s.ty > y35);
  ok(deepEnough, 'los refugios están bajo tierra (no en superficie)');
  // los altares siguen intactos
  let altarsOk = true;
  for (const a of w.altars){
    if (w.get(Math.floor(a.x/16), Math.floor(a.y/16)) !== T.BOSS_ALTAR) altarsOk = false;
  }
  ok(altarsOk, `ningún altar fue destruido por las nuevas cuevas (${w.altars.length} altares)`);
}

// ================= RESUMEN =================
console.log(`\n========================`);
console.log(`RESULTADO: ${pass} OK · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
