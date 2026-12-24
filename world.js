// ============================================================
// ROTTEN EMPIRE — Fase 3.3 · world.js
// Mundo de 100 regiones × 400 tiles (40.000 × 128):
// región 0 = reino_natal, región 99 = zona_jefe,
// regiones intermedias = biomas ponderados por tier con progresión.
// Determinista por seed; cavernas verticales conectan todo.
// ============================================================
import { T, TILE_DEF, ALTAR_BOSSES } from './data.js';
import { BIOMES, BIOME_ORDER } from './biomas.js';
import { makeRng, clamp } from './utils.js';

export const TILE = 16;
export const REGION_W = 400;     // tiles por región
export const REGION_COUNT = 100; // zonas 1 → 100
export const WORLD_W = REGION_W * REGION_COUNT; // 40.000 tiles
export const WORLD_H = 128;

function noise1D(rng, n){
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(rng());
  return (x)=>{
    const i = Math.floor(x), f = x - i;
    const a = pts[clamp(i,0,n)], b = pts[clamp(i+1,0,n)];
    const t = f*f*(3-2*f);
    return a + (b-a)*t;
  };
}
function lerpH(a,b,t){ return a+(b-a)*t; }

// Lista de regiones: {index, biomeId} con progresión por tier
export function buildRegions(seedStr){
  const rng = makeRng(seedStr + ':regions');
  const regions = [{ index:0, biomeId:'reino_natal' }];
  const pool = BIOME_ORDER.filter(b => b !== 'reino_natal' && b !== 'zona_jefe');
  for (let i = 1; i < REGION_COUNT - 1; i++){
    // tier objetivo crece con la región; tope 7 = tier máximo del pool
    // (el endgame previo al jefe se domina por el Castillo de Valen)
    const targetTier = Math.min(7, 1 + Math.floor(i / (REGION_COUNT/10)));
    const weights = pool.map(id => {
      const dist = Math.abs(BIOMES[id].tier - targetTier);
      return { id, w: Math.max(1, 10 - dist * 3) };
    });
    const total = weights.reduce((s,x)=>s+x.w, 0);
    let r = rng() * total, pick = weights[0].id;
    for (const x of weights){ r -= x.w; if (r <= 0){ pick = x.id; break; } }
    regions.push({ index:i, biomeId:pick });
  }
  regions.push({ index: REGION_COUNT-1, biomeId:'zona_jefe' });
  return regions;
}

export class World {
  constructor(seedStr){
    this.seed = String(seedStr);
    this.w = WORLD_W; this.h = WORLD_H;
    this.tiles = new Uint8Array(this.w * this.h);
    this.fluid = new Uint8Array(this.w * this.h);  // F6.2: nivel de agua 1-8 por celda (0=seca)
    this.fluidActive = [];                          // celdas con agua por simular (cola)
    this.edits = null;
    this.spawnX = 0; this.spawnY = 0;
    this.checkpoint = { x:0, y:0 };
    this.regions = buildRegions(this.seed);
    this.discovered = new Set([0]); // regiones descubiertas (índices)
    this.altars = [];               // F5: altares de invocación de jefes
    this.generate();
  }
  // ---- F6.2: FLUIDOS (agua estilo Terraria) ----
  // El agua vive en celdas WATER con nivel 1-8 en this.fluid.
  // wake(x,y): programa esa celda (y vecinas) para el próximo paso de simulación.
  wake(x,y){
    if (!this.inBounds(x,y)) return;
    const i = this.idx(x,y);
    if (this.tiles[i]===T.WATER || this.fluid[i]>0 || TILE_DEF[this.tiles[i]]?.water){
      if (this._wakeSet ? !this._wakeSet.has(i) : !this.fluidActive.includes(i)){
        if (!this._wakeSet) this._wakeSet = new Set();
        this._wakeSet.add(i);
        this.fluidActive.push(i);
      }
    }
  }
  wakeArea(x,y){
    this.wake(x,y); this.wake(x+1,y); this.wake(x-1,y); this.wake(x,y+1); this.wake(x,y-1);
  }
  // convierte una charca/cascada decorativa en agua viva al primer contacto
  // (romper un bloque vecino, entrar nadando…): nivel 8 (celda llena)
  activateWater(x,y){
    if (!this.inBounds(x,y)) return false;
    const i = this.idx(x,y);
    const t = this.tiles[i];
    if (t===T.WATER){ if (this.fluid[i]===0) this.fluid[i]=8; this.wake(x,y); return true; }
    const d = TILE_DEF[t];
    if (d && (d.waterfall || t===T.PUDDLE)){
      this.tiles[i] = T.WATER; this.fluid[i] = 8;
      this.recordEdit(x,y,T.WATER);
      this.wakeArea(x,y);
      return true;
    }
    return false;
  }
  // siembra agua en una celda de aire (llama del propio romper bloques)
  pourWater(x,y){
    if (!this.inBounds(x,y)) return false;
    const i = this.idx(x,y);
    if (this.tiles[i]!==T.AIR && !TILE_DEF[this.tiles[i]]?.replaceable) return false;
    this.tiles[i] = T.WATER; this.fluid[i] = 8;
    this.recordEdit(x,y,T.WATER);
    this.wakeArea(x,y);
    return true;
  }
  waterAt(x,y){
    if (!this.inBounds(x,y)) return 0;
    const i = this.idx(x,y);
    return this.tiles[i]===T.WATER ? this.fluid[i] || 8 : 0;
  }
  // un paso del autómata: procesa la cola activa. dt en pasos (~cada 90 ms).
  stepFluid(){
    if (!this.fluidActive.length) return;
    const cur = this.fluidActive;
    this.fluidActive = []; this._wakeSet = new Set();
    let ops = 0;
    for (const i of cur){
      if (ops > 400) { this.wake(i % this.w, (i / this.w)|0); continue; }  // presupuesto por paso
      const x = i % this.w, y = (i / this.w)|0;
      if (this.tiles[i] !== T.WATER){ this.fluid[i]=0; continue; }
      let lvl = this.fluid[i] || 8;
      // 1) filtrar hacia abajo (chorreo): celda de abajo aire/agua
      const bi = this.idx(x, y+1);
      if (y+1 < this.h){
        const bt = this.tiles[bi];
        const canFlow = bt===T.AIR || TILE_DEF[bt]?.water || TILE_DEF[bt]?.replaceable;
        if (canFlow){
          const bl = this.tiles[bi]===T.WATER ? (this.fluid[bi]||8) : 0;
          const move = Math.min(lvl, 8 - bl);
          if (move > 0){
            if (this.tiles[bi]!==T.WATER){ this.tiles[bi]=T.WATER; this.recordEdit(x,y+1,T.WATER); }
            this.fluid[bi] = bl + move; lvl -= move; ops++;
            this.wake(x, y+1); this.wake(x, y+2);
          }
        } else if (bt===T.PUDDLE || bt===T.WATERFALL){
          this.activateWater(x, y+1);   // charca decorativa → agua viva
        }
      }
      if (lvl <= 0){ this.fluid[i]=0; this.tiles[i]=T.AIR; this.recordEdit(x,y,T.AIR); this.wake(x-1,y); this.wake(x+1,y); this.wake(x,y-1); continue; }
      // 2) desborde lateral: reparte a los vecinos de igual nivel (menor primero)
      for (const dx of [1,-1]){
        const nx = x+dx; if (nx<0 || nx>=this.w) continue;
        const ni = this.idx(nx, y);
        const nt = this.tiles[ni];
        const canSide = nt===T.AIR || TILE_DEF[nt]?.water || TILE_DEF[nt]?.replaceable;
        if (canSide){
          const nl = nt===T.WATER ? (this.fluid[ni]||8) : 0;
          if (nl < lvl - 1){
            const move = Math.min(lvl - nl - 1, lvl);
            if (move > 0){
              if (nt!==T.WATER){ this.tiles[ni]=T.WATER; this.recordEdit(nx,y,T.WATER); }
              this.fluid[ni] = nl + Math.min(move, 8); lvl -= move; ops++;
              this.wake(nx, y); this.wake(nx, y+1);
              if (lvl <= 0) break;
            }
          }
        } else if (nt===T.PUDDLE || nt===T.WATERFALL){
          this.activateWater(nx, y);
        }
      }
      if (lvl !== (this.fluid[i]||8)){
        this.fluid[i] = lvl;
        this.wake(x, y-1); this.wake(x, y+1); this.wake(x-1, y); this.wake(x+1, y);
      }
      if (lvl <= 0){ this.tiles[i]=T.AIR; this.fluid[i]=0; this.recordEdit(x,y,T.AIR); }
    }
  }
  idx(x,y){ return y * this.w + x; }
  inBounds(x,y){ return x>=0 && y>=0 && x<this.w && y<this.h; }
  get(x,y){ return this.inBounds(x,y) ? this.tiles[this.idx(x,y)] : T.BEDROCK; }
  set(x,y,t){ if (this.inBounds(x,y)) this.tiles[this.idx(x,y)] = t; }
  solid(x,y){ return TILE_DEF[this.get(x,y)].solid; }
  light(x,y){ return !!TILE_DEF[this.get(x,y)].light; }

  regionAt(tx){ return clamp(Math.floor(tx / REGION_W), 0, REGION_COUNT-1); }
  biomeAt(tx, ty){
    if (ty !== undefined && this.isUnderground(tx, ty)) return 'caverna';
    return this.regions[this.regionAt(tx)].biomeId;
  }
  stripAt(tx){ return BIOMES[this.biomeAt(tx)]; }

  // ---------------- GENERACIÓN ----------------
  generate(){
    const base = noise1D(makeRng(this.seed), 256);
    const detail = noise1D(makeRng(this.seed+':det'), 512);

    // superficie por región (transición suave entre regiones)
    const surface = new Array(this.w);
    const FADE = 24;
    for (let x = 0; x < this.w; x++){
      const r = this.regionAt(x);
      const b = BIOMES[this.regions[r].biomeId];
      const gh = (b.gen.minHeight + b.gen.maxHeight) / 2;
      const rough = b.gen.rough ?? 8;
      let h = gh * this.h + (base(x/24) + detail(x/7) - 1) * rough * 0.7;
      const d = x - r * REGION_W;
      if (r > 0 && d < FADE){
        const prevB = BIOMES[this.regions[r-1].biomeId];
        const prevH = ((prevB.gen.minHeight+prevB.gen.maxHeight)/2) * this.h;
        h = lerpH(prevH, h, d/FADE);
      }
      surface[x] = clamp(Math.floor(h), 8, this.h-30);
    }
    for (let x=1; x < this.w; x++){
      const d = surface[x] - surface[x-1];
      if (d > 5)  surface[x] = surface[x-1] + 5;
      if (d < -5) surface[x] = surface[x-1] - 5;
    }
    this.surface = surface;

    // relleno por columnas con tiles del bioma de cada región
    for (let x = 0; x < this.w; x++){
      const b = BIOMES[this.regions[this.regionAt(x)].biomeId];
      const s = surface[x];
      for (let y = 0; y < this.h; y++){
        let t = T.AIR;
        if (y === s)        t = this._surfTile(b, x, y);
        else if (y > s && y <= s+3) t = this._subTile(b);
        else if (y > s+3)   t = T.STONE;
        if (y >= this.h-2)  t = T.BEDROCK;
        if (x < 1 || x >= this.w-1) t = (y>=s) ? T.BEDROCK : T.AIR;
        this.set(x,y,t);
      }
    }

    // vegetación y estructuras por región
    for (const reg of this.regions) this._decorateRegion(reg);

    // menas repartidas por todo el mundo (proporcional al ancho)
    const scale = this.w / 400;
    this.veins(makeRng(this.seed+':coal'), T.COAL, Math.floor(90*scale), 5, 9, 0.40);
    this.veins(makeRng(this.seed+':iron'), T.IRON, Math.floor(55*scale), 4, 6, 0.45);
    this.veins(makeRng(this.seed+':gold'), T.GOLD, Math.floor(34*scale), 3, 5, 0.55);
    this.veins(makeRng(this.seed+':gem'),  T.GEM,  Math.floor(18*scale), 2, 4, 0.70);

    // cavernas: random walk continuo a lo largo del mundo
    const caveRng = makeRng(this.seed + ':caves');
    let cx = 4 + Math.floor(caveRng()*(this.w-8));
    let cy = Math.floor(this.h*0.5 + caveRng()*this.h*0.25);
    let vx = caveRng() < .5 ? 1 : -1;
    let stepsTotal = 0;
    const caveBudget = Math.floor(3600 * scale);
    while (stepsTotal < caveBudget){
      const b = BIOMES[this.regions[this.regionAt(cx)].biomeId];
      const freq = b.gen.caveFreq ?? 0.25;
      const localSteps = Math.floor(20 + caveRng()*50);
      for (let i = 0; i < localSteps && stepsTotal < caveBudget; i++){
        const r = 1.4 + caveRng()*2.4;
        this.blob(cx, cy, r, T.AIR, (t)=> t!==T.BEDROCK && t!==T.BOSS_ALTAR);
        cx = clamp(cx + (caveRng()<.75 ? vx : -vx), 3, this.w-4);
        if (caveRng() < .12) vx = -vx;
        cy = clamp(cy + Math.floor(caveRng()*3)-1,
                   surface[clamp(cx,0,this.w-1)] + 4, this.h-4);
        stepsTotal++;
      }
      const skip = Math.floor(10 + (1 - freq) * 90 * caveRng());
      cx = clamp(cx + skip * (caveRng()<.5?-1:1), 3, this.w-4);
      cy = Math.floor(this.h*(0.45 + caveRng()*0.35));
    }

    // decoración de cavernas
    const decoRng = makeRng(this.seed+':deco');
    const decoCount = Math.floor(420 * scale);
    for (let i = 0; i < decoCount; i++){
      const x = 2 + Math.floor(decoRng()*(this.w-4));
      const y = 2 + Math.floor(decoRng()*(this.h-4));
      if (this.get(x,y)===T.AIR && this.solid(x,y+1) && y > surface[clamp(x,0,this.w-1)]+4){
        const r = decoRng();
        this.set(x,y, r<.5 ? T.CAVE_FLOWER : r<.85 ? T.MUSHROOM : T.COBWEB);
      }
    }

    // lava profunda
    const lavaRng = makeRng(this.seed+':lava');
    for (let i = 0; i < Math.floor(30*scale); i++){
      const x = 3 + Math.floor(lavaRng()*(this.w-6));
      const y = this.h - 6 + Math.floor(lavaRng()*3);
      if (this.get(x,y)===T.AIR || this.get(x,y)===T.STONE)
        this.blob(x, y, 1.2+lavaRng()*1.6, T.LAVA, (t)=> t!==T.BEDROCK && (t===T.AIR||t===T.STONE));
    }

    // ---- F6.3: cuevas naturales GRANDES a media profundidad ----
    // Bolsas amplias (r 3-6) que aparecen al cavar hacia abajo: no junto a
    // la superficie (aparecen bajo ~35% del alto del mundo), estilo Terraria.
    const bigRng = makeRng(this.seed + ':bigcaves');
    const bigCount = Math.floor(46 * scale);
    for (let i = 0; i < bigCount; i++){
      const x = 4 + Math.floor(bigRng()*(this.w-8));
      // profundidad mínima: 35% del alto (así no aparecen "muy pronto")
      const yMin = Math.floor(this.h*0.35);
      const y = yMin + Math.floor(bigRng()*(this.h - yMin - 10));
      const r = 3 + bigRng()*3.2;
      this.blob(x, y, r, T.AIR, (t)=> t!==T.BEDROCK && t!==T.BOSS_ALTAR);
    }

    // ---- F6.3: refugios subterráneos abandonados (gente que murió ahí) ----
    // Habitaciones de ladrillo urbano con muebles rotos, telarañas y un
    // cofre de tesoro. Con lamparín apagado y restos: cuentan una historia.
    const shelterRng = makeRng(this.seed + ':shelters');
    const shelterCount = Math.floor(8 * scale);   // ~1 refugio cada 500 tiles: hallazgo especial
    this.shelters = [];   // posiciones para spawn de loot/enemigos
    let attempts = 0;
    let placed = 0;
    while (placed < shelterCount && attempts < shelterCount*40){
      attempts++;
      const rx = 8 + Math.floor(shelterRng()*(this.w-20));
      const ry = Math.floor(this.h*0.4) + Math.floor(shelterRng()*(this.h*0.45));
      const rw = 9 + Math.floor(shelterRng()*5);    // ancho 9-13
      const rh = 5 + Math.floor(shelterRng()*2);    // alto 5-6
      // buscar suelo sólido y techo: la sala debe estar DENTRO de roca
      let ok = true;
      for (let dx=0; dx<rw && ok; dx++){
        for (let dy=0; dy<rh+1 && ok; dy++){
          const t = this.get(rx+dx, ry+dy);
          if (t===T.AIR || t===T.LAVA || t===T.BEDROCK || t===T.BOSS_ALTAR) ok = false;
        }
      }
      if (!ok) continue;
      // tallar la sala
      for (let dx=1; dx<rw-1; dx++) for (let dy=1; dy<rh-1; dy++) this.set(rx+dx, ry+dy, T.AIR);
      // muros y techo de ladrillo urbano (refugio construido)
      for (let dx=0; dx<rw; dx++){ this.set(rx+dx, ry, T.CITY_BRICK); this.set(rx+dx, ry+rh-1, T.CITY_BRICK); }
      for (let dy=0; dy<rh; dy++){ this.set(rx, ry+dy, T.CITY_BRICK); this.set(rx+rw-1, ry+dy, T.CITY_BRICK); }
      // puerta abierta (hueco en el muro): por donde entraron… y no salieron
      const doorSide = shelterRng()<.5 ? 0 : rw-1;
      const doorY = ry + rh - 2;
      this.set(rx+doorSide, doorY, T.AIR); this.set(rx+doorSide, doorY-1, T.AIR);
      // mobiliario abandonado: fogata apagada→antorcha, silla volcada, telarañas
      const fx = rx + 2 + Math.floor(shelterRng()*(rw-4));
      this.set(fx, ry+rh-2, T.TORCH);                     // antorcha aún encendida
      this.set(rx+1, ry+rh-2, T.MUSHROOM);                // humedad
      this.set(rx+rw-2, ry+rh-2, T.COBWEB);               // abandono
      if (shelterRng()<.7) this.set(rx+rw-3, ry+rh-3, T.PAINTING);  // cuadro torcido en la pared
      if (shelterRng()<.6) this.set(rx+2, ry+1, T.COBWEB);
      // COFRE DEL TESORO: el botín de quien se refugió aquí
      const chestX = rx + Math.floor(rw/2);
      this.set(chestX, ry+rh-2, T.CHEST);
      this.shelters.push({ x:(chestX+0.5)*16, y:(ry+rh-1)*16, tx: chestX, ty: ry+rh-2 });
      placed++;
    }

    // spawn en el reino natal (región 0, zona plana)
    let sx = 20;
    for (let x = 12; x < 60; x++){
      if (Math.abs(surface[x]-surface[x+1])===0 && this.get(x, surface[x]-1)===T.AIR){ sx = x; break; }
    }
    this.spawnX = sx * TILE; this.spawnY = (surface[sx]-3) * TILE;
    this.checkpoint = { x: this.spawnX, y: this.spawnY };
  }

  // vegetación/estructuras de una región completa
  _decorateRegion(reg){
    const b = BIOMES[reg.biomeId];
    const x0 = reg.index * REGION_W, x1 = x0 + REGION_W;
    const vegRng = makeRng(this.seed + ':veg' + reg.index);
    const surface = this.surface;
    const flat = (x)=> x+2 < this.w && Math.abs(surface[x]-surface[x+1]) <= 1;
    // F4.5: deco.treeDensity manda; si no, gen.treeDensity (unificado)
    const treeD = b.deco?.treeDensity ?? b.gen?.treeDensity ?? 0;
    if (treeD > 0){
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < treeD && flat(x)){ this._tree(x, surface[x], vegRng); x += 2; }
      }
    }
    if (b.deco?.pineDensity){
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < b.deco.pineDensity && flat(x)){ this._pine(x, surface[x], vegRng); x += 2; }
      }
    }
    if (b.deco?.jungleTreeDensity){
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < b.deco.jungleTreeDensity){ this._jungleTree(x, surface[x], vegRng); x += 2; }
      }
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < (b.deco.vineDensity||0)){
          const sy = surface[x];
          for (let y = sy-1; y > sy-4; y--) if (this.get(x,y)===T.AIR) this.set(x,y,T.VINE);
        }
      }
    }
    if (b.deco?.cactusDensity){
      for (let x = x0+6; x < x1-3; x++){
        if (vegRng() < b.deco.cactusDensity && flat(x)){
          const h2 = 2 + Math.floor(vegRng()*2);
          for (let i = 1; i <= h2; i++) if (this.get(x,surface[x]-i)===T.AIR) this.set(x, surface[x]-i, T.CACTUS);
          x += 3;
        }
      }
    }
    if (b.deco?.swampTreeDensity){
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < b.deco.swampTreeDensity){ this._swampTree(x, surface[x], vegRng); x += 2; }
      }
      for (let x = x0+2; x < x1-2; x++){
        if (vegRng() < (b.deco.puddleDensity||0)*0.3
            && this.get(x, surface[x])!==T.BEDROCK && this.get(x, surface[x])!==T.AIR){
          this.set(x, surface[x], T.PUDDLE);
          if (vegRng()<.5 && x+1 < this.w && this.get(x+1, surface[x])!==T.BEDROCK && this.get(x+1, surface[x])!==T.AIR)
            this.set(x+1, surface[x], T.PUDDLE);
        }
      }
    }
    if (b.deco?.spikeDensity){
      for (let x = x0+3; x < x1-3; x++){
        if (vegRng() < b.deco.spikeDensity && flat(x)){
          const h2 = 1 + Math.floor(vegRng()*2);
          for (let i = 1; i <= h2; i++) if (this.get(x,surface[x]-i)===T.AIR) this.set(x, surface[x]-i, T.STONE);
        }
      }
    }
    if (b.deco?.ruinDensity){
      const r2 = makeRng(this.seed+':ruin'+reg.index);
      for (let x = x0+6; x < x1-8; x += 8 + Math.floor(r2()*14)){
        if (r2() < b.deco.ruinDensity*3) this._ruin(x, surface, r2);
      }
    }
    if (b.deco?.houseDensity){
      const r3 = makeRng(this.seed+':house'+reg.index);
      for (let x = x0+6; x < x1-12; x += 14 + Math.floor(r3()*12)){
        this._house(x, surface, r3, b);
      }
    }
    if (b.deco?.castleDensity){
      const r4 = makeRng(this.seed+':castle'+reg.index);
      for (let x = x0+10; x < x1-16; x += 40 + Math.floor(r4()*30)){
        this._castle(x, surface, r4);
      }
    }
    // ---- F4.5: lagunas de superficie (charcos grandes tallados en valles) ----
    if (b.deco?.lagoonDensity){
      const lRng = makeRng(this.seed+':lagoon'+reg.index);
      const tries = Math.floor(b.deco.lagoonDensity * 5);   // ~1-4 por región
      for (let i = 0; i < tries; i++){
        const cx = x0 + 8 + Math.floor(lRng()*(REGION_W-16));
        // buscar un valle: punto local más bajo con paredes a ambos lados
        let best = null;
        for (let k = 0; k < 30; k++){
          const x = cx + Math.floor(lRng()*40-20);
          if (x < x0+6 || x > x1-7) continue;
          const s = surface[x];
          const left  = Math.min(surface[x-3], surface[x-2], surface[x-1]);
          const right = Math.min(surface[x+1], surface[x+2], surface[x+3]);
          if (left <= s && right <= s && s >= this.h-3) continue;
          if (left <= s+1 && right <= s+1){ best = x; break; }   // rodeado de terreno más alto
        }
        if (best === null) continue;
        // tallar la laguna: anchura 4-9, fondo curvo, rellena de PUDDLE
        const wdt = 4 + Math.floor(lRng()*6);
        const dep = 2 + Math.floor(lRng()*3);
        const s0 = surface[best];
        for (let dx = 0; dx < wdt; dx++){
          const x = best + dx;
          if (x >= x1-2) break;
          // no tallar en columnas más altas que el punto del valle (laderas)
          if (surface[x] < s0) continue;
          // profundidad parabólica: profunda al centro, somera en los bordes
          const t = (dx + 0.5) / wdt;             // 0..1
          const d = Math.min(5, Math.max(1, Math.round(dep * 4 * t * (1-t) + 1)));
          for (let y = s0; y < s0 + d; y++){
            if (y >= this.h-2) break;
            if (this.get(x,y) === T.BEDROCK) break;
            this.set(x, y, T.PUDDLE);              // agua hasta el fondo tallado
          }
        }
      }
    }
    // ---- F4.5: cascadas en acantilados (montaña, nieve, jungla) ----
    if (b.deco?.waterfallDensity){
      const wfRng = makeRng(this.seed+':wf'+reg.index);
      const triesW = Math.floor(b.deco.waterfallDensity * 8);
      for (let i = 0; i < triesW; i++){
        // buscar pared: caída de 2+ tiles entre columnas contiguas
        for (let k = 0; k < 40; k++){
          const x = x0 + 4 + Math.floor(wfRng()*(REGION_W-8));
          if (x < 3 || x > this.w-4) continue;
          const s = surface[x], sPrev = surface[x-1];
          if (sPrev <= s - 2){    // pared a la izquierda
            // columna de agua pegada al acantilado, de la cornisa al suelo
            for (let y = sPrev; y < s; y++){
              if (this.get(x, y)===T.AIR) this.set(x, y, T.WATERFALL);
            }
            // charco al pie
            if (this.get(x, s) !== T.AIR && this.get(x, s) !== T.BEDROCK) this.set(x, s, T.PUDDLE);
            break;
          }
        }
      }
    }

    // ---- F5: altar de invocación del jefe (biomas clave, 1 por región) ----
    if (ALTAR_BOSSES[reg.biomeId]){
      const aRng = makeRng(this.seed+':altar'+reg.index);
      // buscar zona plana de 7 tiles hacia el centro de la región
      for (let k = 0; k < 60; k++){
        const ax = x0 + Math.floor(REGION_W*0.3) + Math.floor(aRng()*REGION_W*0.4);
        if (ax < x0+8 || ax > x1-9) continue;
        let flatW = 0;
        for (let d = -3; d <= 3; d++) if (Math.abs(surface[ax+d]-surface[ax]) === 0) flatW++;
        if (flatW < 7) continue;
        // pedestal: altar central + ruinas a los lados
        const ay = surface[ax];
        this.set(ax, ay-1, T.BOSS_ALTAR);
        for (const dx of [-2,-1,1,2]) if (this.get(ax+dx, ay-1)===T.AIR) this.set(ax+dx, ay-1, T.RUIN_BRICK);
        if (this.get(ax-2, ay-2)===T.AIR) this.set(ax-2, ay-2, T.RUIN_BRICK);
        if (this.get(ax+2, ay-2)===T.AIR) this.set(ax+2, ay-2, T.RUIN_BRICK);
        this.altars.push({ x: ax*TILE+8, y: (ay-1)*TILE, biome: reg.biomeId, boss: ALTAR_BOSSES[reg.biomeId] });
        break;
      }
    }
  }

  // superficie según bioma
  _surfTile(b, x, y){
    switch (b.id){
      case 'reino_natal':    return ((x*7+y)%9===0) ? T.RUIN_BRICK : T.GRASS;
      case 'desierto':       return T.SAND;
      case 'montana':        return T.STONE;
      case 'nieve':          return T.SNOW;
      case 'ciudad_pobre':   return T.CITY_BRICK;
      case 'pantano':        return (x%5===0) ? T.PUDDLE : T.DIRT;
      case 'ciudad_rica':    return T.MARBLE;
      case 'reino_castillo': return T.CASTLE_BRICK;
      case 'zona_jefe':      return T.DIRT;
      default:               return T.GRASS; // bosque, jungla
    }
  }
  _subTile(b){
    switch (b.id){
      case 'desierto':       return T.SANDSTONE;
      case 'nieve':          return T.ICE;
      case 'ciudad_pobre':   return T.CITY_BRICK;
      case 'ciudad_rica':    return T.MARBLE;
      case 'reino_castillo': return T.CASTLE_BRICK;
      default:               return T.DIRT;
    }
  }

  // ---------- vegetación ----------
  _tree(x, s, rng){
    if (!this.solid(x,s) || this.get(x,s)===T.AIR) return;
    const h = 4 + Math.floor(rng()*4);
    for (let i = 1; i <= h; i++) this.set(x, s-i, T.WOOD);
    for (let lx = x-2; lx <= x+2; lx++)
      for (let ly = s-h-2; ly <= s-h+1; ly++){
        const dx=Math.abs(lx-x), dy=ly-(s-h);
        if (dx+Math.abs(dy) <= 3 && this.get(lx,ly)===T.AIR && rng() < .92) this.set(lx,ly,T.LEAF);
      }
  }
  _pine(x, s, rng){
    if (!this.solid(x,s) || this.get(x,s)===T.AIR) return;
    const h = 5 + Math.floor(rng()*3);
    for (let i = 1; i <= h; i++) this.set(x, s-i, T.PINE);
    for (let ly = s-h-3; ly <= s-h+1; ly++){
      const dx = Math.abs(ly-(s-h-3));
      for (let lx = x-dx; lx <= x+dx; lx++)
        if (this.inBounds(lx,ly) && this.get(lx,ly)===T.AIR && rng()<.9) this.set(lx, ly, T.LEAF);
    }
  }
  _jungleTree(x, s, rng){
    if (!this.solid(x,s) || this.get(x,s)===T.AIR) return;
    const h = 6 + Math.floor(rng()*4);
    for (let i = 1; i <= h; i++) this.set(x, s-i, T.JUNGLE_TREE);
    for (let lx = x-3; lx <= x+3; lx++)
      for (let ly = s-h-2; ly <= s-h+2; ly++){
        const dx=Math.abs(lx-x), dy=Math.abs(ly-(s-h));
        if (dx+dy <= 4 && this.get(lx,ly)===T.AIR && rng() < .9) this.set(lx,ly,T.LEAF);
      }
  }
  _swampTree(x, s, rng){
    if (!this.solid(x,s) || this.get(x,s)===T.AIR) return;
    const h = 3 + Math.floor(rng()*2);
    for (let i = 1; i <= h; i++) this.set(x, s-i, T.SWAMP_TREE);
    for (let lx = x-2; lx <= x+2; lx++)
      for (let ly = s-h-1; ly <= s-h+1; ly++)
        if ((Math.abs(lx-x)+Math.abs(ly-(s-h)) <= 3) && this.get(lx,ly)===T.AIR && rng()<.8)
          this.set(lx,ly,T.LEAF);
  }
  _ruin(x, surface, rng){
    const wdt = 3 + Math.floor(rng()*3);
    const h = 2 + Math.floor(rng()*3);
    for (let dx=0; dx<wdt; dx++){
      const col = clamp(x+dx, 2, this.w-3);
      const sy = surface[col];
      for (let i=1; i<=h; i++)
        if (rng() < .72 && this.get(col, sy-i)===T.AIR) this.set(col, sy-i, T.RUIN_BRICK);
    }
  }
  _house(x, surface, rng, b){
    const wdt = 6 + Math.floor(rng()*3), h = 4;
    const brick = b.id==='ciudad_rica' ? T.GOLD_BRICK : T.CITY_BRICK;
    const x0 = clamp(x, 2, this.w-3-wdt);
    const sy = surface[clamp(x0+(wdt>>1),0,this.w-1)];
    for (let dx=0; dx<wdt; dx++){
      const col = clamp(x0+dx, 1, this.w-2);
      for (let y=surface[col]; y<sy; y++) this.set(col,y, brick);
      for (let y=sy+1; y<sy+5; y++) if (this.solid(col,y) && this.get(col,y)!==T.BEDROCK) this.set(col,y,T.DIRT);
      for (let i=1; i<=h+2; i++) if (this.get(col, sy-i)!==T.BEDROCK) this.set(col, sy-i, T.AIR);
      surface[col] = sy;
      this.set(col, sy, brick);
    }
    for (let i=1; i<=h; i++){
      this.set(x0, sy-i, brick);
      this.set(x0+wdt-1, sy-i, brick);
    }
    for (let dx=0; dx<wdt; dx++) this.set(clamp(x0+dx,0,this.w-1), sy-h-1, brick);
    for (let dx=1; dx<wdt-1; dx++)
      for (let i=1; i<=h-1; i++) this.set(x0+dx, sy-i, T.AIR);
    this.set(x0+(wdt>>1), sy-1, T.AIR); // puerta
    this.set(x0+1, sy-2, T.TORCH);
  }
  _castle(x, surface, rng){
    const h = 8 + Math.floor(rng()*5), wdt = 5;
    const x0 = clamp(x, 2, this.w-3-wdt);
    const sy = surface[clamp(x0+2,0,this.w-1)];
    for (let dx=0; dx<wdt; dx++){
      const col = clamp(x0+dx,1,this.w-2);
      for (let y=surface[col]; y<=sy; y++) if (this.get(col,y)!==T.BEDROCK) this.set(col,y, T.CASTLE_BRICK);
      for (let i=1; i<=h; i++) this.set(col, sy-i, T.CASTLE_BRICK);
      surface[col] = sy;
      if (dx===0 || dx===wdt-1 || dx===2) this.set(col, sy-h-1, T.CASTLE_BRICK);
    }
    for (let i=2; i<=h-1; i++)
      for (let dx=1; dx<wdt-1; dx++) this.set(clamp(x0+dx,0,this.w-1), sy-i, T.AIR);
    this.set(clamp(x0+2,0,this.w-1), sy-2, T.TORCH);
    this.set(clamp(x0+2,0,this.w-1), sy-1, T.AIR);
  }

  // ---------- helpers ----------
  blob(cx, cy, r, tile, filterFn){
    const ri = Math.ceil(r);
    for (let dy=-ri; dy<=ri; dy++) for (let dx=-ri; dx<=ri; dx++){
      if (dx*dx+dy*dy <= r*r){
        const x=cx+dx, y=cy+dy;
        if (this.inBounds(x,y)){
          const cur = this.get(x,y);
          if (!filterFn || filterFn(cur)) this.set(x,y,tile);
        }
      }
    }
  }
  veins(rng, tile, count, minLen, maxLen, depthFrac){
    for (let i = 0; i < count; i++){
      let x = 2 + Math.floor(rng()*(this.w-4));
      let y = Math.floor(this.h*depthFrac + rng()*(this.h*(1-depthFrac) - 4));
      const len = minLen + Math.floor(rng()*(maxLen-minLen+1));
      for (let s = 0; s < len; s++){
        if (this.inBounds(x,y) && this.get(x,y)===T.STONE) this.set(x,y,tile);
        x += Math.floor(rng()*3)-1;
        y += Math.floor(rng()*3)-1;
      }
    }
  }
  surfaceY(x){
    x = clamp(Math.floor(x), 0, this.w-1);
    for (let y = 0; y < this.h; y++) if (this.solid(x,y)) return y;
    return this.h-1;
  }
  isUnderground(x,y){
    const s = this.surface ? this.surface[clamp(Math.floor(x),0,this.w-1)] : Math.floor(this.h*0.3);
    return y > s + 1;
  }
  // descubre la región de la posición; devuelve el índice si ES nueva
  discover(tx){
    const r = this.regionAt(tx);
    const isNew = !this.discovered.has(r);
    this.discovered.add(r);
    return isNew ? r : null;
  }
  editsMap(){ return this.edits ?? (this.edits = new Map()); }
  recordEdit(x,y,t){ this.editsMap().set(this.idx(x,y), t); }
  applyEdits(map){
    this.edits = map;
    for (const [idx, t] of map){
      const x = idx % this.w, y = Math.floor(idx / this.w);
      this.set(x, y, t);
      // F6.2: agua guardada recupera su nivel y se re-despierta al cargar
      if (t===T.WATER){ this.fluid[idx] = 8; this.wake(x,y); }
    }
  }
}
