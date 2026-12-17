// ============================================================
// ROTTEN EMPIRE — Fase 3 · world.js
// Mundo procedural con seed · 11 biomas horizontales en franjas
// (transiciones suaves entre parámetros gen) + cavernas verticales
// ============================================================
import { T, TILE_DEF } from './data.js';
import { BIOMES, BIOME_ORDER } from './biomas.js';
import { makeRng, clamp } from './utils.js';

export const TILE = 16;
export const WORLD_W = 760;   // en tiles (11 biomas × ~70 + colchón)
export const WORLD_H = 96;

// Ruido 1D suave (value noise con interpolación)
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

// Franja horizontal de cada bioma: [x0, x1)
export function biomeStrips(){
  const strips = [];
  for (const id of BIOME_ORDER){
    const b = BIOMES[id];
    const next = BIOME_ORDER[BIOME_ORDER.indexOf(id)+1];
    const x1 = next ? BIOMES[next].x0 : WORLD_W;
    strips.push({ id, x0: b.x0, x1 });
  }
  return strips;
}

const FADE = 24; // ancho de transición entre biomas (tiles)
function lerpH(a,b,t){ return a+(b-a)*t; }

export class World {
  constructor(seedStr){
    this.seed = String(seedStr);
    this.w = WORLD_W; this.h = WORLD_H;
    this.tiles = new Uint8Array(this.w * this.h);
    this.edits = null;
    this.spawnX = 0; this.spawnY = 0;
    this.checkpoint = { x:0, y:0 };
    this.strips = biomeStrips();
    this.generate();
  }
  idx(x,y){ return y * this.w + x; }
  inBounds(x,y){ return x>=0 && y>=0 && x<this.w && y<this.h; }
  get(x,y){ return this.inBounds(x,y) ? this.tiles[this.idx(x,y)] : T.BEDROCK; }
  set(x,y,t){ if (this.inBounds(x,y)) this.tiles[this.idx(x,y)] = t; }
  solid(x,y){ return TILE_DEF[this.get(x,y)].solid; }
  light(x,y){ return !!TILE_DEF[this.get(x,y)].light; }

  // bioma por posición: subterráneo → caverna; si no, franja horizontal
  biomeAt(tx, ty){
    if (ty !== undefined && this.isUnderground(tx, ty)) return 'caverna';
    const s = this.stripAt(tx);
    return s ? s.id : 'bosque';
  }
  stripAt(tx){
    for (const s of this.strips) if (tx >= s.x0 && tx < s.x1) return BIOMES[s.id];
    return BIOMES.bosque;
  }

  // ---------------- GENERACIÓN ----------------
  generate(){
    const rng = makeRng(this.seed);
    const base = noise1D(rng, 128);
    const detail = noise1D(makeRng(this.seed+':det'), 256);

    // superficie por franjas: altura objetivo del bioma + ruido del bioma
    const surface = new Array(this.w);
    for (let x = 0; x < this.w; x++){
      const b = this.stripAt(x);
      const gh = (b.gen.minHeight + b.gen.maxHeight) / 2;
      const rough = b.gen.rough ?? 8;
      let h = gh * this.h + (base(x/24) + detail(x/7) - 1) * rough * 0.7;
      // transición suave con el bioma anterior (fundido de altura)
      const sIdx = this.strips.findIndex(st => x >= st.x0 && x < st.x1);
      if (sIdx > 0){
        const s = this.strips[sIdx];
        const d = x - s.x0;
        if (d < FADE){
          const prev = BIOMES[this.strips[sIdx-1].id];
          const prevH = ((prev.gen.minHeight+prev.gen.maxHeight)/2) * this.h;
          const t = d/FADE;
          h = lerpH(prevH, h, t);
        }
      }
      surface[x] = clamp(Math.floor(h), 8, this.h-30);
    }
    // --- Suavizado final: ningún salto brusco entre columnas vecinas ---
    for (let x=1; x < this.w; x++){
      const d = surface[x] - surface[x-1];
      if (d > 5)  surface[x] = surface[x-1] + 5;
      if (d < -5) surface[x] = surface[x-1] - 5;
    }
    this.surface = surface;

    // --- Relleno por columnas con tiles del bioma ---
    for (let x = 0; x < this.w; x++){
      const b = this.stripAt(x);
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

    // --- Cavernas: random walk continuo, frecuencia según bioma ---
    const caveRng = makeRng(this.seed + ':caves');
    let cx = 4 + Math.floor(caveRng()*(this.w-8));
    let cy = Math.floor(this.h*0.5 + caveRng()*this.h*0.25);
    let vx = caveRng() < .5 ? 1 : -1;
    let stepsTotal = 0;
    const caveBudget = 3600;
    while (stepsTotal < caveBudget){
      const b = this.stripAt(cx);
      const freq = b.gen.caveFreq ?? 0.25;
      const localSteps = Math.floor(20 + caveRng()*50);
      for (let i = 0; i < localSteps && stepsTotal < caveBudget; i++){
        const r = 1.4 + caveRng()*2.4;
        this.blob(cx, cy, r, T.AIR, (t)=> t!==T.BEDROCK);
        cx = clamp(cx + (caveRng()<.75 ? vx : -vx), 3, this.w-4);
        if (caveRng() < .12) vx = -vx;
        cy = clamp(cy + Math.floor(caveRng()*3)-1,
                   surface[clamp(cx,0,this.w-1)] + 4, this.h-4);
        stepsTotal++;
      }
      // biomas poco cavernosos: saltos más largos entre tramos
      const skip = Math.floor(10 + (1 - freq) * 90 * caveRng());
      cx = clamp(cx + skip * (caveRng()<.5?-1:1), 3, this.w-4);
      cy = Math.floor(this.h*(0.45 + caveRng()*0.35));
    }

    // --- Menas en todo el mundo ---
    this.veins(makeRng(this.seed+':coal'), T.COAL, 90, 5, 9, 0.40);
    this.veins(makeRng(this.seed+':iron'), T.IRON, 55, 4, 6, 0.45);
    this.veins(makeRng(this.seed+':gold'), T.GOLD, 34, 3, 5, 0.55);
    this.veins(makeRng(this.seed+':gem'),  T.GEM,  18, 2, 4, 0.70);

    // --- Vegetación y estructuras por bioma ---
    for (const s of this.strips){
      const b = BIOMES[s.id];
      const vegRng = makeRng(this.seed + ':veg' + s.id);
      const flat = (x)=> x+2 < this.w && Math.abs(surface[x]-surface[x+1]) <= 1;
      if (b.deco?.treeDensity){
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < b.deco.treeDensity && flat(x)){ this._tree(x, surface[x], vegRng); x += 2; }
        }
      }
      if (b.deco?.pineDensity){
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < b.deco.pineDensity && flat(x)){ this._pine(x, surface[x], vegRng); x += 2; }
        }
      }
      if (b.deco?.jungleTreeDensity){
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < b.deco.jungleTreeDensity){ this._jungleTree(x, surface[x], vegRng); x += 2; }
        }
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < (b.deco.vineDensity||0)){
            const sy = surface[x];
            for (let y = sy-1; y > sy-4; y--) if (this.get(x,y)===T.AIR) this.set(x,y,T.VINE);
          }
        }
      }
      if (b.deco?.cactusDensity){
        for (let x = s.x0+6; x < s.x1-3; x++){
          if (vegRng() < b.deco.cactusDensity && flat(x)){
            const h2 = 2 + Math.floor(vegRng()*2);
            for (let i = 1; i <= h2; i++) if (this.get(x,surface[x]-i)===T.AIR) this.set(x, surface[x]-i, T.CACTUS);
            x += 3;
          }
        }
      }
      if (b.deco?.swampTreeDensity){
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < b.deco.swampTreeDensity){ this._swampTree(x, surface[x], vegRng); x += 2; }
        }
        for (let x = s.x0+2; x < s.x1-2; x++){
          if (vegRng() < (b.deco.puddleDensity||0)*0.3
              && this.get(x, surface[x])!==T.BEDROCK && this.get(x, surface[x])!==T.AIR){
            this.set(x, surface[x], T.PUDDLE);
            if (vegRng()<.5 && x+1 < this.w && this.get(x+1, surface[x])!==T.BEDROCK && this.get(x+1, surface[x])!==T.AIR)
              this.set(x+1, surface[x], T.PUDDLE);
          }
        }
      }
      if (b.deco?.spikeDensity){
        for (let x = s.x0+3; x < s.x1-3; x++){
          if (vegRng() < b.deco.spikeDensity && flat(x)){
            const h2 = 1 + Math.floor(vegRng()*2);
            for (let i = 1; i <= h2; i++) if (this.get(x,surface[x]-i)===T.AIR) this.set(x, surface[x]-i, T.STONE);
          }
        }
      }
      if (b.deco?.ruinDensity){
        const r2 = makeRng(this.seed+':ruin'+s.id);
        for (let x = s.x0+6; x < s.x1-8; x += 8 + Math.floor(r2()*14)){
          if (r2() < b.deco.ruinDensity*3) this._ruin(x, surface, r2);
        }
      }
      if (b.deco?.houseDensity){
        const r3 = makeRng(this.seed+':house'+s.id);
        for (let x = s.x0+6; x < s.x1-12; x += 14 + Math.floor(r3()*12)){
          this._house(x, surface, r3, b);
        }
      }
      if (b.deco?.castleDensity){
        const r4 = makeRng(this.seed+':castle'+s.id);
        for (let x = s.x0+10; x < s.x1-16; x += 40 + Math.floor(r4()*30)){
          this._castle(x, surface, r4);
        }
      }
    }

    // --- Decoración de cavernas ---
    const decoRng = makeRng(this.seed+':deco');
    for (let i = 0; i < 420; i++){
      const x = 2 + Math.floor(decoRng()*(this.w-4));
      const y = 2 + Math.floor(decoRng()*(this.h-4));
      if (this.get(x,y)===T.AIR && this.solid(x,y+1) && y > surface[clamp(x,0,this.w-1)]+4){
        const r = decoRng();
        this.set(x,y, r<.5 ? T.CAVE_FLOWER : r<.85 ? T.MUSHROOM : T.COBWEB);
      }
    }

    // --- Lava profunda ---
    const lavaRng = makeRng(this.seed+':lava');
    for (let i = 0; i < 30; i++){
      const x = 3 + Math.floor(lavaRng()*(this.w-6));
      const y = this.h - 6 + Math.floor(lavaRng()*3);
      if (this.get(x,y)===T.AIR || this.get(x,y)===T.STONE)
        this.blob(x, y, 1.2+lavaRng()*1.6, T.LAVA, (t)=> t!==T.BEDROCK && (t===T.AIR||t===T.STONE));
    }

    // --- Playa inicial ---
    for (let x = 0; x < 10; x++){
      const s = surface[x];
      for (let y = s; y <= s+2; y++){
        const cur = this.get(x,y);
        if (cur===T.GRASS || cur===T.DIRT) this.set(x,y,T.SAND);
      }
    }

    // --- Spawn en el reino natal (zona plana) ---
    let sx = 20;
    for (let x = 12; x < 38; x++){
      if (Math.abs(surface[x]-surface[x+1])===0 && this.get(x, surface[x]-1)===T.AIR){ sx = x; break; }
    }
    this.spawnX = sx * TILE; this.spawnY = (surface[sx]-3) * TILE;
    this.checkpoint = { x: this.spawnX, y: this.spawnY };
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
    // casita urbana: paredes de ladrillo, techo plano, antorcha dentro
    const wdt = 6 + Math.floor(rng()*3), h = 4;
    const brick = b.id==='ciudad_rica' ? T.GOLD_BRICK : T.CITY_BRICK;
    const x0 = clamp(x, 2, this.w-3-wdt);
    const sy = surface[clamp(x0+(wdt>>1),0,this.w-1)];
    // aplanar y construir
    for (let dx=0; dx<wdt; dx++){
      const col = clamp(x0+dx, 1, this.w-2);
      // rellenar bajo el nivel del suelo
      for (let y=surface[col]; y<sy; y++) this.set(col,y, brick);
      for (let y=sy+1; y<sy+5; y++) if (this.solid(col,y) && this.get(col,y)!==T.BEDROCK) this.set(col,y,T.DIRT);
      // limpiar arriba
      for (let i=1; i<=h+2; i++) if (this.get(col, sy-i)!==T.BEDROCK) this.set(col, sy-i, T.AIR);
      surface[col] = sy;
      // suelo
      this.set(col, sy, brick);
    }
    // paredes y techo
    for (let i=1; i<=h; i++){
      this.set(x0, sy-i, brick);
      this.set(x0+wdt-1, sy-i, brick);
    }
    for (let dx=0; dx<wdt; dx++) this.set(clamp(x0+dx,0,this.w-1), sy-h-1, brick);
    // interior hueco + puerta + antorcha
    for (let dx=1; dx<wdt-1; dx++)
      for (let i=1; i<=h-1; i++) this.set(x0+dx, sy-i, T.AIR);
    this.set(x0+(wdt>>1), sy-1, T.AIR); // puerta
    this.set(x0+1, sy-2, T.TORCH);
  }
  _castle(x, surface, rng){
    // torre con almenas y antorcha interior
    const h = 8 + Math.floor(rng()*5), wdt = 5;
    const x0 = clamp(x, 2, this.w-3-wdt);
    const sy = surface[clamp(x0+2,0,this.w-1)];
    for (let dx=0; dx<wdt; dx++){
      const col = clamp(x0+dx,1,this.w-2);
      for (let y=surface[col]; y<=sy; y++) if (this.get(col,y)!==T.BEDROCK) this.set(col,y, T.CASTLE_BRICK);
      for (let i=1; i<=h; i++) this.set(col, sy-i, T.CASTLE_BRICK);
      surface[col] = sy;
      if (dx===0 || dx===wdt-1 || dx===2) this.set(col, sy-h-1, T.CASTLE_BRICK); // almenas
    }
    // interior hueco
    for (let i=2; i<=h-1; i++)
      for (let dx=1; dx<wdt-1; dx++) this.set(clamp(x0+dx,0,this.w-1), sy-i, T.AIR);
    this.set(clamp(x0+2,0,this.w-1), sy-2, T.TORCH);
    this.set(clamp(x0+2,0,this.w-1), sy-1, T.AIR); // puerta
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
