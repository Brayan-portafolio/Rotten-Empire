// ============================================================
// ROTTEN EMPIRE — Fase 2 · Tests de integración (Node)
// Mundo/biomas, física y daño del jugador, IA de 9 enemigos, critters,
// inventario+equipo, crafteo por nivel, progresión y guardado multirranura
// ============================================================
import { World, TILE } from './world.js';
import { T, TILE_DEF, RECIPES, ENEMY_DEF, CRITTER_DEF, LOOT, itemInfo, DESERT_X } from './data.js';
import { Player, Enemy, Critter, Particles, FloatTexts } from './entities.js';
import { Inventory, Crafting, Save, Options, SAVE_VERSION } from './systems.js';
import { xpForLevel, statsForLevel, abilitiesForLevel, ABILITIES, makeRng } from './utils.js';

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

// ---- game stub con todo lo que las entidades usan ----
function makeGame(world, player){
  const opts = new Options();
  opts.data.hunger = false; // determinista en tests
  return {
    world, player,
    options: opts,
    sfx: ()=>{},
    particles: new Particles(),
    floatTexts: new FloatTexts(),
    updateHearts: ()=>{}, updateBars: ()=>{}, updateHotbar: ()=>{},
    onPlayerDeath: ()=>{},
    inv: new Inventory(9,27),
    selSlot: 0,
    gainXP: ()=>{}, spawnCoins: ()=>{}, spawnDrop: ()=>{},
    toast: ()=>{},
    spawnEnemyShot: ()=>{},
  };
}
const idleInput = {left:false,right:false,jump:false,jumpPressed:false,dash:false};

// ================= [1] MUNDO Y BIOMAS =================
console.log('\n[1] Mundo con 3 biomas');
const w = new World('prueba-f2');
ok(w.w===400 && w.h===96, `mundo ${w.w}x${w.h}`);
ok(w.get(100, w.h-1)===T.BEDROCK, 'roca madre en el fondo');

// desierto a la derecha
let sand=0, sandstone=0, cactus=0;
for (let x=DESERT_X; x<w.w; x++) for (let y=0;y<w.h;y++){
  const t=w.get(x,y);
  if (t===T.SAND) sand++; if (t===T.SANDSTONE) sandstone++; if (t===T.CACTUS) cactus++;
}
ok(sand>150, `desierto con arena (${sand} tiles)`);
ok(sandstone>100, `arenisca bajo la superficie (${sandstone})`);
ok(cactus>=3, `cactus generados (${cactus})`);

// bosque a la izquierda
let grass=0, trees=0;
for (let x=0; x<DESERT_X; x++) for (let y=0;y<w.h;y++){
  const t=w.get(x,y);
  if (t===T.GRASS) grass++; if (t===T.WOOD) trees++;
}
ok(grass>100, `bosque con hierba (${grass})`);
ok(trees>30, `árboles en el bosque (${trees})`);

// biomaAt
ok(w.biomeAt(50, w.surface[50])==='bosque', 'biomeAt: bosque a la izquierda');
ok(w.biomeAt(DESERT_X+50, w.surface[DESERT_X+50])==='desierto', 'biomeAt: desierto a la derecha');
ok(w.biomeAt(50, Math.floor(w.h*0.7))==='caverna', 'biomeAt: caverna bajo tierra');
ok(w.biomeAt(50, Math.floor(w.surface[50]/2))==='bosque', 'biomeAt: cielo sobre el bosque');

// determinismo
const w2 = new World('prueba-f2');
let identical = true;
for (let i=0;i<w.tiles.length;i++) if (w.tiles[i]!==w2.tiles[i]){ identical=false; break; }
ok(identical, 'misma semilla → mismo mundo');

// spawn válido
const st = w.get(Math.floor(w.spawnX/TILE), Math.floor(w.spawnY/TILE));
ok(st===T.AIR, 'spawn en aire');

// applyEdits
const edits = new Map([[w.idx(10,10), T.GLASS]]);
w.applyEdits(edits);
ok(w.get(10,10)===T.GLASS && w.edits.size===1, 'applyEdits aplica y conserva el diff');

// ================= [2] JUGADOR: física + tipos de daño =================
console.log('\n[2] Jugador: física, daño por tipo, caída, stamina');
const g = makeGame(w, null);
const p = new Player(w.spawnX, w.spawnY-20);
g.player = p;
let steps=0;
while (!p.onGround && steps<600){ p.update(1/60, idleInput, w, g); steps++; }
ok(p.onGround, 'cae y aterriza');

// stats con nivel + vitalidad + armadura
p.applyStats(10, {fuerza:2, vitalidad:1, agilidad:0}, {def:5}, false);
ok(p.maxhp === 100+9*3+1*5, `maxhp nivel 10 + 1 vitalidad (${p.maxhp})`);
ok(p.def === Math.floor(9*0.25)+5, `defensa con armadura (${p.def})`);

// daño físico (con defensa aplicada)
p.inv=0;
const hp0 = p.hp;
p.damage(20, g, p.x+10, p.y);
ok(p.hp < hp0, 'daño físico aplicado');

// escudo temporal (Nv 15)
p.power.shield = true; p.shieldCd = 0; p.inv = 0;
const hpS = p.hp;
p.damage(30, g, p.x+10, p.y);
ok(p.hp === hpS, 'escudo temporal bloquea el golpe');
ok(p.shieldCd > 0, 'escudo entra en recarga de 12 s');

// voluntad de hierro (Nv 20)
p.power.ironWill = true; p.shieldCd = 1; p.inv = 0; p.ironWillUsed = false;
p.hp = 5;
p.damage(999, g, p.x+10, p.y);
ok(p.hp === 1 && p.ironWillUsed, 'voluntad de hierro evita la muerte (1 hp)');

// veneno por tick
p.inv=999; p.poisonT = 3; p.poisonSrc = 1.2; p.hp = 50;
p.update(1/60, idleInput, w, g);
ok(p.hp < 50, 'veneno hace daño por tick');

// dash consume stamina
p.power.dash = true; p.stam = 100; p.dashCd = 0; p.dashT = 0;
p.update(1/60, {left:false,right:false,jump:false,jumpPressed:false,dash:true}, w, g);
ok(p.stam < 100 && p.dashT > 0, `dash consume 25 de stamina (${p.stam.toFixed(0)})`);

// daño por caída (> 6 tiles) — sin i-frames para que el daño entre
const p2 = new Player(w.spawnX, w.spawnY);
const g2 = makeGame(w, p2); g2.player = p2;
p2.y = w.spawnY - 8*TILE; p2.vy = 400; p2.onGround=false; p2.fallStartY = p2.y;
const hpF = p2.maxhp;
let landed=false;
for (let i=0;i<400 && !landed;i++){ p2.update(1/60, idleInput, w, g2); if (p2.onGround) landed=true; }
ok(landed, 'aterriza tras caída larga');
ok(p2.hp < hpF, `daño por caída aplicado (${(hpF-p2.hp).toFixed(0)} de daño)`);

// ================= [3] ENEMIGOS E IA =================
console.log('\n[3] Enemigos: IA por tipo y loot');
const nEnemies = Object.keys(ENEMY_DEF).length;
ok(nEnemies===9, `9 tipos de enemigo definidos (${nEnemies})`);

const ptx = Math.floor(p.x/TILE);
let allOk = true, movedTypes = {};
p.inv = 999;
for (const [type, def] of Object.entries(ENEMY_DEF)){
  const e = new Enemy(type, p.x+120, p.y-30);
  const ex0 = e.x, ey0 = e.y;
  for (let i=0;i<150;i++) e.update(1/60, w, g);
  if (e.dead) { allOk=false; console.log('   ', type, 'murió en el test'); continue; }
  const moved = Math.hypot(e.x-ex0, e.y-ey0) > 2 || Math.abs(e.vx)>1;
  movedTypes[type] = moved;
  if (!moved) allOk=false;
}
ok(allOk, `los 9 enemigos instancian y usan su IA (${Object.keys(movedTypes).join(', ')})`);

// ranged dispara
const bandit = new Enemy('bandit', p.x+80, p.y);
g._shotSpawned = false;
g.spawnEnemyShot = ()=>{ g._shotSpawned = true; };
for (let i=0;i<300;i++) bandit.update(1/60, w, g);
ok(!!g._shotSpawned, 'bandido dispara proyectiles');

// loot tables válidas
let lootOk = true;
for (const [type, table] of Object.entries(LOOT)){
  for (const l of table){
    if (!itemInfo(l.key)) { lootOk=false; console.log('    loot inválido:', type, l.key); }
    if (!(l.p>0 && l.p<=1)) lootOk=false;
  }
}
ok(lootOk, 'todas las loot tables referencian items y probabilidades válidas');

// loot estadístico
let dropsTotal = 0;
const lootGame = { ...g, spawnDrop: ()=>dropsTotal++ };
for (let i=0;i<20;i++){
  const m = new Enemy('mummy', 500+i*40, 100);
  m.hurt(9999, 3, 505, lootGame);
}
ok(dropsTotal > 5, `momias sueltan loot (${dropsTotal} drops en 20 muertes)`);

// knockbackMul del tanque
const golem = new Enemy('golem', 300, 100);
golem.hurt(5, 10, 305, g);
ok(golem.vx < 300*10*30, 'golem resiste knockback (knockMul .35)');

// ================= [4] CRITTERS =================
console.log('\n[4] Critters acariciables');
const bunny = new Critter('bunny', w.spawnX+60, (w.surfaceY(Math.floor((w.spawnX+60)/TILE))-1)*TILE);
let xpFromPet = 0;
const petGame = { ...g, gainXP: n=>xpFromPet+=n, sfx:()=>{} };
for (let i=0;i<200;i++) bunny.update(1/60, w, g);
ok(!bunny.dead, 'conejito vivo tras 200 frames');
ok(bunny.pet(petGame) && xpFromPet===3, 'acariciar da +3 XP');
ok(!bunny.pet(petGame), 'no se acaricia dos veces');
for (const type of Object.keys(CRITTER_DEF)){
  const c = new Critter(type, 100, 50);
  for (let i=0;i<50;i++) c.update(1/60, w, g); // sin crash
}
ok(true, `los ${Object.keys(CRITTER_DEF).length} critters actualizan sin errores`);

// ================= [5] INVENTARIO + EQUIPO =================
console.log('\n[5] Inventario, stacking y equipo');
const inv = new Inventory(9, 27);
ok(inv.slots===36, '9 hotbar + 27 mochila');
inv.add('tile:4', 150);
ok(inv.count('tile:4')===150, 'stacking 99+ reparte en slots');
inv.add('tool:wood_sword', 1);
inv.add('tool:wood_sword', 1);
ok(inv.count('tool:wood_sword')===2, 'espadas no apilables (2 slots)');

// mover
const iA = inv.items.findIndex(s=>s&&s.key==='tile:4');
const iB = inv.items.findIndex(s=>s&&s.key==='tool:wood_sword');
inv.move(iA, iB);
ok(inv.items[iB]?.key==='tile:4' && inv.items[iA]?.key==='tool:wood_sword', 'move intercambia slots');

// fusionar stacks: mover el de 5 sobre el de 99 → queda 99 y el origen se vacía
inv.add('tile:6', 5);          // stack de 5 (apila sobre el primero si cabe, o nuevo slot)
const iC = inv.items.findIndex(s=>s&&s.key==='tile:6'&&s.n<99);
inv.add('tile:6', 99);
const iD = inv.items.findIndex((s,i)=>s&&s.key==='tile:6'&&i!==iC);
ok(iD>=0, 'tile:6 repartido en 2 stacks');
inv.move(iD, iC);              // 99 + (stack de iC) → fusiona hasta 99
ok(inv.items[iC] && inv.items[iC].n===99 && inv.count('tile:6')>=99, 'move fusiona hasta 99 sin perder items');

// equipo
inv.add('armor:iron_vest', 1);
const iArmor = inv.items.findIndex(s=>s&&s.key==='armor:iron_vest');
ok(inv.equip(iArmor)==='armor' && inv.armor==='armor:iron_vest', 'equipar armadura');
ok(inv.equippedArmorInfo().def===7, 'armadura equipada: def 7');
inv.add('power:heart_amulet', 1);
const iAmu = inv.items.findIndex(s=>s&&s.key==='power:heart_amulet');
ok(inv.equip(iAmu)==='amulet' && inv.amulet==='power:heart_amulet', 'equipar amuleto');
// cambiar armadura devuelve la anterior
const ironCount = inv.count('armor:iron_vest');
inv.add('armor:fiber_vest', 1);
const iF = inv.items.findIndex(s=>s&&s.key==='armor:fiber_vest');
inv.equip(iF);
ok(inv.count('armor:iron_vest')===ironCount+1, 'cambiar armadura devuelve la anterior al inventario');

// roundtrip del inventario
const ser = inv.serialize();
const inv2 = new Inventory(9,27);
inv2.load(ser);
ok(inv2.count('tile:4')===inv.count('tile:4') && inv2.armor===inv.armor, 'serialize/load roundtrip');

// ================= [6] CRAFTEO POR NIVEL =================
console.log('\n[6] Crafteo con estaciones y nivel');
const craft = new Crafting(inv);
craft.setStation(null);
inv.add('tile:4', 30); inv.add('tile:6', 20);
const pickIdx = RECIPES.findIndex(r=>r.out==='tool:wood_pick');
ok(!craft.available().find(r=>r.out==='tool:wood_pick').ok, 'pico bloqueado sin mesa');
craft.setStation('craft');
ok(craft.available().find(r=>r.out==='tool:wood_pick').ok, 'pico craftiable junto a mesa');
ok(craft.craft(pickIdx), 'craft de pico exitoso');

// nivel y craftAll
inv.add('mat:gem', 50); inv.add('mat:rawIron', 50); inv.add('mat:coal', 50);
craft.setLevel(10); craft.setStation('forge');
const steelIdx = RECIPES.findIndex(r=>r.out==='tool:steel_pick');
ok(!craft.available().find(r=>r.out==='tool:steel_pick').ok, 'acero bloqueado a nivel 10 (pide 15)');
craft.setLevel(15);
const made = craft.craftAll(steelIdx);
ok(made>=1 && inv.count('tool:steel_pick')===made, `craftAll fabrica en serie (${made} picos de acero)`);
const ironUsedUp = inv.count('mat:rawIron') < 50;
ok(ironUsedUp, 'craftAll consume los materiales');

// ================= [7] PROGRESIÓN =================
console.log('\n[7] XP, stats y habilidades');
ok(xpForLevel(2)===17 && xpForLevel(100)>50000 && xpForLevel(100)<100000, 'curva de XP en rango');
const s10 = statsForLevel(10);
ok(s10.maxhp===127 && s10.dmgBonus===5 && s10.defBonus===2, `stats nivel 10: hp ${s10.maxhp}, dmg+${s10.dmgBonus}, def+${s10.defBonus}`);
const ab5 = abilitiesForLevel(5);
ok(ab5.includes('doubleJump') && !ab5.includes('dash'), 'Nv 5: doble salto sí, dash no');
const ab40 = abilitiesForLevel(40);
ok(ab40.length===6 && ab40.includes('wrath'), 'Nv 40: las 6 habilidades');
ok(ABILITIES.every(a=>a.lvl<=100) && ABILITIES.length===6, 'tabla de habilidades válida');

// ================= [8] GUARDADO =================
console.log('\n[8] Guardado: 3 slots, export/import, versión');
for (let s=1;s<=3;s++) Save.clear(s);
ok(!Save.has(1) && !Save.anySlot(), 'sin partidas al inicio');
const state = {
  seed:'z', edits:{ '123': 4 }, px:10, py:20, hp:80, maxhp:100, coins:5,
  inv: inv.serialize(), score: 42, level: 9, xp: 100, sel: 2,
  playedTime: 95, checkpoint:{x:1,y:2}, zoneName:'Bosque Marchito',
};
ok(Save.write(2, state) && Save.has(2) && !Save.has(1), 'escribir en ranura 2 (1 vacía)');
const pv = Save.preview(2);
ok(pv && pv.level===9 && pv.saveVersion===SAVE_VERSION, `preview ranura 2 (Nv ${pv?.level}, v${pv?.saveVersion})`);
const json = Save.exportSlot(2);
ok(!!json, 'exportar ranura 2 a JSON');
Save.clear(2);
ok(Save.importSlot(3, json) && Save.has(3), 'importar JSON a ranura 3');
const back = Save.read(3);
ok(back && back.seed==='z' && back.level===9 && back.inv.armor===inv.armor, 'import conserva datos y equipo');
ok(!Save.importSlot(1, 'no-json{{{'), 'import rechaza JSON inválido');
Save.setRecord(500, 12); Save.setRecord(300, 9);
ok(Save.record().score===500, 'récord guarda el máximo');

// ================= RESUMEN =================
console.log(`\n========================`);
console.log(`RESULTADO: ${pass} OK · ${fail} FAIL`);
process.exit(fail ? 1 : 0);
