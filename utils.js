// ============================================================
// ROTTEN EMPIRE — Fase 2 · utils.js
// RNG determinista, curva de XP, stats y habilidades
// ============================================================

// --- Hash de semilla (acepta cualquier string) ---
export function xmur3(str){
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++){
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function(){
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function mulberry32(a){
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RNG con seed para generación de mundo
export function makeRng(seedStr){
  const h = xmur3(String(seedStr));
  return mulberry32(h());
}

// Interpolación y utilidades matemáticas
export const clamp  = (v,a,b)=> v<a?a : v>b?b : v;
export const lerp   = (a,b,t)=> a+(b-a)*t;
export const dist2  = (x1,y1,x2,y2)=>{ const dx=x2-x1, dy=y2-y1; return dx*dx+dy*dy; };

// Curva de XP: nivel 1..100. Suave, sin grinding puro.
// Incremento por nivel ≈ 10 + 3·n^1.3 → total ~53k XP para llegar a 100.
export const XP_TABLE = (()=>{
  const t = new Array(101).fill(0);
  for (let n=2; n<=100; n++){
    t[n] = t[n-1] + 10 + Math.floor(3 * Math.pow(n, 1.3));
  }
  return t; // XP acumulada necesaria para alcanzar nivel n
})();
export function xpForLevel(l){ return XP_TABLE[clamp(l,1,100)] || 0; }

// ---------------- STATS POR NIVEL ----------------
// Pequeños incrementos automáticos: el jugador mejora con cada nivel.
// Además: 1 punto de habilidad cada 5 niveles para repartir (fuerza/vitalidad/agilidad).
export function statsForLevel(level){
  const l = clamp(level, 1, 100);
  return {
    maxhp: 100 + Math.floor((l-1) * 3),        // +3 vida por nivel → 397 en Nv 100
    dmgBonus: Math.floor((l-1) * 0.6),          // daño añadido a golpes
    defBonus: Math.floor((l-1) * 0.25),         // defensa pasiva
    speedBonus: Math.min(30, Math.floor((l-1) * 0.4)), // velocidad máx extra (tope +30)
  };
}

// ---------------- HABILIDADES DESBLOQUEABLES POR NIVEL ----------------
export const ABILITIES = [
  { lvl:5,  id:'doubleJump', name:'Doble salto',   icon:'🪽', desc:'Salta una segunda vez en el aire.' },
  { lvl:15, id:'shield',     name:'Escudo temporal', icon:'🛡️', desc:'Burbuja que absorbe el próximo golpe (recarga 12 s).' },
  { lvl:20, id:'dash',       name:'Sprint',        icon:'💨', desc:'Impulso rápido (Shift/Q o botón). ¡Solo los dignos coren!' },
  { lvl:20, id:'ironWill',   name:'Voluntad de hierro', icon:'✨', desc:'Al recibir daño letal, sobrevives con 1 de vida (1 vez por vida).' },
  { lvl:30, id:'regen',      name:'Regeneración',  icon:'🌱', desc:'+1 vida cada 3 s fuera de combate.' },
  { lvl:40, id:'wrath',      name:'Ira real',      icon:'🔥', desc:'+15% de daño con todo.' },
];
export function abilitiesForLevel(level){
  return ABILITIES.filter(a => level >= a.lvl).map(a => a.id);
}

// Formato compacto de números
export function fmt(n){ return n >= 1000 ? (n/1000).toFixed(1).replace('.0','')+'k' : String(n); }

// Tiempo jugado legible
export function fmtTime(s){
  s = Math.floor(s);
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ============================================================
// F6.2: helpers del modo construcción (testeables sin DOM)
// ============================================================
// ¿se puede colocar tileId en (tx,ty)? Reglas de place():
// - celda vacía o reemplazable (charca/cascada)
// - un bloque sólido no puede pisar el cuerpo del jugador
//   (salvo su propia columna: eso es hacer una torre, permitido)
export function canPlaceTile(world, player, TILE_DEF, T, tx, ty, tileId){
  if (!world.inBounds(tx, ty)) return false;
  const t0 = world.get(tx, ty);
  if (t0 !== T.AIR && !TILE_DEF[t0]?.replaceable) return false;
  const tileDef = TILE_DEF[tileId];
  if (tileDef && tileDef.solid){
    const px0 = player.x - player.w/2, px1 = player.x + player.w/2;
    const py0 = player.y - player.h/2, py1 = player.y + player.h/2;
    const tileTop = ty*16, tileBottom = (ty+1)*16;
    // solape AABB del bloque con el CUERPO (no con la columna propia:
    // debajo de los pies hacer torre siempre está permitido)
    const overlapsBody = tx*16 < px1 && (tx+1)*16 > px0 &&
                         tileTop < py1 && tileBottom > py0;
    const isOwnColumn = tx === Math.floor(player.x/16);
    if (overlapsBody && !isOwnColumn) return false;
  }
  return true;
}
