// ============================================================
// ROTTEN EMPIRE — Fase 3 · Tests de integración (Node)
// 12 biomas, transiciones, fauna por bioma, enemigos con pesos,
// inventario/equipo, crafteo, progresión y guardado multirranura
// ============================================================
import { World, TILE } from './world.js';
import { T, TILE_DEF, RECIPES, ENEMY_DEF, LOOT, itemInfo } from './data.js';
import { BIOMES, BIOME_ORDER, pickWeighted } from './biomas.js';
import { CRITTERS } from './critters.js';
import { Player, Enemy, Critter, Particles, FloatTexts } from './entities.js';
import { Inventory, Crafting, Save, Options, SAVE_VERSION } from './systems.js';
import { xpForLevel, statsForLevel, abilitiesForLevel } from './utils.js';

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

// ================= [2] MUNDO 12 BIOMAS =================
console.log('\n[2] Mundo con 12 biomas y transiciones');
const w = new World('prueba-f3');
ok(w.w===760 && w.h===96, `mundo ${w.w}x${w.h}`);
ok(w.get(100, w.h-1)===T.BEDROCK, 'roca madre en el fondo');

const surfChecks = [
  ['reino_natal', 20], ['bosque', 60], ['desierto', 200], ['montana', 280],
  ['nieve', 350], ['ciudad_pobre', 420], ['jungla', 480], ['pantano', 540],
  ['ciudad_rica', 600], ['reino_castillo', 660], ['zona_jefe', 720],
];
let surfOk = true;
for (const [id, x] of surfChecks){
  const s = w.surface[x];
  const bio = w.biomeAt(x, s);
  if (bio !== id) { surfOk=false; console.log(`    en x=${x} esperaba ${id} pero biomeAt dice ${bio}`); }
}
ok(surfOk, 'biomeAt devuelve el bioma correcto en cada franja');

ok(w.get(350, w.surface[350])===T.SNOW, 'superficie de nieve en Tierras Heladas');
ok(w.get(200, w.surface[200])===T.SAND, 'superficie de arena en el desierto');
// ciudad rica: superficie de mármol O ladrillo dorado (las casas usan GOLD_BRICK)
const richTiles = [600, 610, 620, 630].map(x=>w.get(x, w.surface[x]));
ok(richTiles.some(t=>t===T.MARBLE || t===T.GOLD_BRICK),
  `Distrito Dorado con mármol/ladrillo dorado (${richTiles.map(t=>TILE_DEF[t]?.name||t).join(', ')})`);
ok(w.get(660, w.surface[660])===T.CASTLE_BRICK, 'sillería en el Castillo de Valen');
ok(w.biomeAt(60, Math.floor(w.h*0.7))==='caverna', 'bajo tierra = caverna (en bosque)');
ok(w.biomeAt(500, Math.floor(w.h*0.7))==='caverna', 'bajo tierra = caverna (en jungla)');

let maxJump = 0;
for (let x=1; x<w.w; x++) maxJump = Math.max(maxJump, Math.abs(w.surface[x]-w.surface[x-1]));
ok(maxJump <= 6, `transiciones suaves (máx. salto de superficie: ${maxJump} tiles)`);

let houses=0, castleT=0;
for (let x=390; x<640; x++) for (let y=0;y<w.h;y++){ const t=w.get(x,y); if (t===T.CITY_BRICK||t===T.GOLD_BRICK) houses++; }
for (let x=630; x<760; x++) for (let y=0;y<w.h;y++){ if (w.get(x,y)===T.CASTLE_BRICK) castleT++; }
ok(houses>60, `ladrillo urbano generado (${houses} tiles)`);
ok(castleT>80, `sillería de castillo generada (${castleT})`);

const w2 = new World('prueba-f3');
let identical = true;
for (let i=0;i<w.tiles.length;i++) if (w.tiles[i]!==w2.tiles[i]){ identical=false; break; }
ok(identical, 'misma semilla → mismo mundo (12 biomas)');
const w3 = new World('otra');
let diff = 0;
for (let i=0;i<w.tiles.length;i++) if (w.tiles[i]!==w3.tiles[i]) diff++;
ok(diff > 5000, `semilla distinta → mundo distinto (${diff} tiles)`);

const spawnBiome = w.biomeAt(Math.floor(w.spawnX/TILE), Math.floor(w.spawnY/TILE));
ok(spawnBiome==='reino_natal', `spawn en el reino natal (${spawnBiome})`);
ok(w.get(Math.floor(w.spawnX/TILE), Math.floor(w.spawnY/TILE))===T.AIR, 'spawn en aire');

const edits = new Map([[w.idx(10,10), T.GLASS]]);
w.applyEdits(edits);
ok(w.get(10,10)===T.GLASS && w.edits.size===1, 'applyEdits aplica y conserva el diff');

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

// ================= [8] GUARDADO =================
console.log('\n[8] Guardado con worldW (migración)');
for (let s=1;s<=3;s++) Save.clear(s);
const state = {
  seed:'z', worldW: 760, edits:{'10':4}, px:10, py:20, hp:80, maxhp:100, coins:5,
  inv: inv.serialize(), score:42, level:9, xp:100, sel:2,
  playedTime:95, checkpoint:{x:1,y:2}, zoneName:'Ruinas', biomeSeen:['reino_natal'],
};
ok(Save.write(2, state) && Save.has(2), 'guardar con worldW');
const back = Save.read(2);
ok(back.worldW===760 && back.saveVersion===SAVE_VERSION, 'worldW + saveVersion persisten');
const json = Save.exportSlot(2);
Save.clear(2);
ok(Save.importSlot(3, json) && Save.read(3).worldW===760, 'export/import conserva worldW');
ok(!Save.importSlot(1, 'basura{'), 'import rechaza JSON inválido');

// ================= RESUMEN =================
console.log(`\n========================`);
console.log(`RESULTADO: ${pass} OK · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
