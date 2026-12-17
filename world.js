// ============================================================
// ROTTEN EMPIRE — Fase 2 · world.js
// Mundo tile-based procedural con seed · 3 biomas horizontales:
// bosque (izq) → desierto (der) y cavernas bajo la superficie
// ============================================================
import { T, TILE_DEF, DESERT_X } from './data.js';
import { makeRng, clamp } from './utils.js';

export const TILE = 16;              // px por tile
export const WORLD_W = 400;          // ancho en tiles
export const WORLD_H = 96;           // alto en tiles

// Ruido 1D suave (value noise con interpolación)
function noise1D(rng, n){
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(rng());
  return (x)=>{
    const i = Math.floor(x), f = x - i;
    const a = pts[clamp(i,0,n)], b = pts[clamp(i+1,0,n)];
    const t = f*f*(3-2*f); // smoothstep
    return a + (b-a)*t;
  };
}

export class World {
  constructor(seedStr){
    this.seed = String(seedStr);
    this.w = WORLD_W; this.h = WORLD_H;
    this.tiles = new Uint8Array(this.w * this.h);
    this.edits = null;              // Map lazy: idx → tile (solo ediciones del jugador)
    this.spawnX = 0; this.spawnY = 0;
    this.checkpoint = { x:0, y:0 };
    this.generate();
  }
  idx(x,y){ return y * this.w + x; }
  inBounds(x,y){ return x>=0 && y>=0 && x<this.w && y<this.h; }
  get(x,y){ return this.inBounds(x,y) ? this.tiles[this.idx(x,y)] : T.BEDROCK; }
  set(x,y,t){ if (this.inBounds(x,y)) this.tiles[this.idx(x,y)] = t; }

  solid(x,y){ return TILE_DEF[this.get(x,y)].solid; }
  light(x,y){ return !!TILE_DEF[this.get(x,y)].light; }

  // Bioma según posición (x en tiles, y en tiles)
  biomeAt(tx, ty){
    if (ty !== undefined && this.isUnderground(tx,ty)) return 'caverna';
    return tx >= DESERT_X ? 'desierto' : 'bosque';
  }

  // ---------------- GENERACIÓN ----------------
  generate(){
    const rng = makeRng(this.seed);
    const baseNoise  = noise1D(rng, 64);
    const detailNoise= noise1D(rng, 128);
    const duneNoise  = noise1D(makeRng(this.seed+':dunes'), 48);

    const surface = new Array(this.w);
    for (let x = 0; x < this.w; x++){
      // dunas más suaves en el desierto (transición suave de 40 tiles)
      const desertFrac = clamp((x - DESERT_X + 20) / 40, 0, 1); // 0=bosque 1=desierto
      const nForest = baseNoise(x/28)*14 + detailNoise(x/9)*6;
      const nDune   = duneNoise(x/34)*8 + detailNoise(x/13)*3;
      surface[x] = Math.floor(this.h*0.28 + nForest*(1-desertFrac) + nDune*desertFrac);
    }
    this.surface = surface;

    // --- Relleno vertical ---
    for (let x = 0; x < this.w; x++){
      const s = surface[x];
      const isDesert = x >= DESERT_X;
      for (let y = 0; y < this.h; y++){
        let t = T.AIR;
        if (y === s)        t = isDesert ? T.SAND : T.GRASS;
        else if (y > s && y <= s+3) t = isDesert ? T.SANDSTONE : T.DIRT;
        else if (y > s+3)   t = T.STONE;
        if (y >= this.h-2)  t = T.BEDROCK;
        if (x < 1 || x >= this.w-1) t = (y>=s) ? T.BEDROCK : T.AIR;
        this.set(x,y,t);
      }
    }
    // franja de transición: arena se filtra en el borde del bosque
    for (let x = DESERT_X-8; x < DESERT_X; x++){
      const s = surface[x];
      for (let y = s; y <= s+1; y++) if (this.get(x,y)===T.GRASS) this.set(x,y,T.SAND);
    }

    // --- Cavernas (random walk + blobs) ---
    const caveRng = makeRng(this.seed + ':caves');
    for (let c = 0; c < 30; c++){
      let cx = Math.floor(caveRng()*this.w);
      let cy = Math.floor(surface[clamp(cx,0,this.w-1)] + 4 + caveRng()*(this.h - surface[clamp(cx,0,this.w-1)] - 8));
      let vx = caveRng() < .5 ? 1 : -1;
      const steps = 30 + Math.floor(caveRng()*70);
      for (let i = 0; i < steps; i++){
        const r = 1.6 + caveRng()*2.2;
        this.blob(cx, cy, r, T.AIR, (t)=> t!==T.BEDROCK);
        cx = clamp(cx + (caveRng()<.7 ? vx : -vx), 2, this.w-3);
        if (caveRng() < .15) vx = -vx;
        cy = clamp(cy + Math.floor(caveRng()*3)-1, surface[clamp(cx,0,this.w-1)]+3, this.h-4);
      }
    }

    // --- Menas (vetas). depthFrac = fracción de altura donde empiezan ---
    this.veins(makeRng(this.seed+':coal'), T.COAL, 44, 5, 9, 0.40);
    this.veins(makeRng(this.seed+':iron'), T.IRON, 26, 4, 6, 0.45);
    this.veins(makeRng(this.seed+':gold'), T.GOLD, 16, 3, 5, 0.55);
    this.veins(makeRng(this.seed+':gem'),  T.GEM,   8, 2, 4, 0.70);

    // --- Playa inicial (arena en el bosque del principio) ---
    for (let x = 0; x < 14; x++){
      const s = surface[x];
      for (let y = s; y <= s+2; y++){
        const cur = this.get(x,y);
        if (cur===T.GRASS || cur===T.DIRT) this.set(x,y,T.SAND);
      }
    }

    // --- Árboles del bosque (no en desierto) ---
    const treeRng = makeRng(this.seed+':trees');
    for (let x = 6; x < DESERT_X-4; x++){
      if (treeRng() < 0.16 && Math.abs(surface[x]-surface[x+1]) <= 1){
        const h = 4 + Math.floor(treeRng()*4);
        const s = surface[x];
        if (this.get(x,s) !== T.GRASS) continue;
        for (let i = 1; i <= h; i++) this.set(x, s-i, T.WOOD);
        for (let lx = x-2; lx <= x+2; lx++)
          for (let ly = s-h-2; ly <= s-h+1; ly++){
            const dx=Math.abs(lx-x), dy=ly-(s-h);
            if (dx+Math.abs(dy) <= 3 && this.get(lx,ly)===T.AIR && treeRng() < .92) this.set(lx,ly,T.LEAF);
          }
        x += 2;
      }
    }

    // --- Cactus del desierto ---
    const cactusRng = makeRng(this.seed+':cactus');
    for (let x = DESERT_X+6; x < this.w-6; x++){
      if (cactusRng() < 0.10 && Math.abs(surface[x]-surface[x+1]) <= 1){
        const h = 2 + Math.floor(cactusRng()*2);
        const s = surface[x];
        if (this.get(x,s) !== T.SAND) continue;
        for (let i = 1; i <= h; i++) if (this.get(x,s-i)===T.AIR) this.set(x, s-i, T.CACTUS);
        x += 3;
      }
    }

    // --- Decoración de cavernas ---
    const decoRng = makeRng(this.seed+':deco');
    for (let i = 0; i < 220; i++){
      const x = 2 + Math.floor(decoRng()*(this.w-4));
      const y = 2 + Math.floor(decoRng()*(this.h-4));
      if (this.get(x,y)===T.AIR && this.solid(x,y+1) && y > surface[clamp(x,0,this.w-1)]+4){
        const r = decoRng();
        this.set(x,y, r<.5 ? T.CAVE_FLOWER : r<.85 ? T.MUSHROOM : T.COBWEB);
      }
    }

    // --- Lava en las profundidades ---
    const lavaRng = makeRng(this.seed+':lava');
    for (let i = 0; i < 18; i++){
      const x = 3 + Math.floor(lavaRng()*(this.w-6));
      const y = this.h - 6 + Math.floor(lavaRng()*3);
      if (this.get(x,y)===T.AIR || this.get(x,y)===T.STONE)
        this.blob(x, y, 1.2+lavaRng()*1.6, T.LAVA, (t)=> t!==T.BEDROCK && (t===T.AIR||t===T.STONE||t===T.DIRT));
    }

    // --- Spawn del jugador (zona plana cercana al inicio) ---
    let sx = 20;
    for (let x = 15; x < 60; x++){
      if (Math.abs(surface[x]-surface[x+1])===0 && this.get(x, surface[x]-1)===T.AIR){ sx = x; break; }
    }
    this.spawnX = sx * TILE; this.spawnY = (surface[sx]-3) * TILE;
    this.checkpoint = { x: this.spawnX, y: this.spawnY };
  }

  // Blob circular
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

  // Veta mineral: random walk que reemplaza piedra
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

  // Altura de superficie (primer tile sólido desde arriba) — para spawns
  surfaceY(x){
    x = clamp(Math.floor(x), 0, this.w-1);
    for (let y = 0; y < this.h; y++) if (this.solid(x,y)) return y;
    return this.h-1;
  }

  // ¿Punto bajo tierra? (para luz de cueva y música)
  isUnderground(x,y){
    const s = this.surface ? this.surface[clamp(Math.floor(x),0,this.w-1)] : Math.floor(this.h*0.28);
    return y > s + 1;
  }

  // Ediciones del jugador (diff vs regeneración)
  editsMap(){ return this.edits ?? (this.edits = new Map()); }
  recordEdit(x,y,t){ this.editsMap().set(this.idx(x,y), t); }
  applyEdits(map){
    this.edits = map;
    for (const [idx, t] of map){
      const x = idx % this.w, y = Math.floor(idx / this.w);
      this.set(x, y, t);
    }
  }
}
