// ============================================================
// ROTTEN EMPIRE — Fase 2 · systems.js
// Inventario (equipo + no-apilables), crafteo (nivel + múltiple),
// guardado (3 slots + export/import) y audio (WebAudio)
// ============================================================
import { RECIPES, itemInfo } from './data.js';

// ============================================================
// INVENTARIO — 9 hotbar + 27 mochila + 2 equipo (armadura, amuleto)
// ============================================================
export class Inventory {
  constructor(hotbarN=9, bagN=27){
    this.hotbarN = hotbarN;
    this.slots = hotbarN + bagN;
    this.items = new Array(this.slots).fill(null); // {key, n}
    this.armor = null;      // key de armadura equipada ('armor:iron_vest')
    this.amulet = null;     // key de amuleto equipado ('power:heart_amulet')
  }
  maxStack(key){
    const info = itemInfo(key);
    return info && info.stackable ? 99 : 1;   // herramientas/armas/amuletos no se apilan
  }
  add(key, n=1){
    const stack = this.maxStack(key);
    // 1) apilar en existentes
    if (stack > 1){
      for (const s of this.items){
        if (s && s.key===key && s.n < stack){ const take=Math.min(n, stack-s.n); s.n+=take; n-=take; if(n<=0) return true; }
      }
    }
    // 2) hueco libre
    for (let i=0;i<this.items.length;i++){
      if (!this.items[i]){
        this.items[i]={key, n:Math.min(n, stack)};
        // F6: armas con durabilidad empiezan "recién forjadas"
        const inf = itemInfo(key);
        if (inf && inf.dur) this.items[i].dur = inf.dur;
        n-=Math.min(n,stack); if(n<=0) return true;
      }
    }
    return n<=0; // inventario lleno → se pierde el resto
  }
  // F6: desgaste de arma — resta 1 de durabilidad al slot indicado;
  // devuelve 'ok' | 'dull' (cambió de filo) | 'broken' (se rompió)
  wearWeapon(slotIdx){
    const it = this.items[slotIdx];
    if (!it) return 'ok';
    const info = itemInfo(it.key);
    if (!info || !info.dur || it.dur===undefined) return 'ok';
    const edgeBefore = this._edgeState(it, info);
    it.dur--;
    const edgeAfter = this._edgeState(it, info);
    if (it.dur <= 0){
      this.items[slotIdx] = null;
      return 'broken';
    }
    return edgeBefore===edgeAfter ? 'ok' : 'dull';
  }
  // filo según durabilidad restante: Afilada >60% · Desgastada 30-60% · Embotada <30%
  _edgeState(it, info){
    const r = it.dur / info.dur;
    return r > 0.6 ? 'sharp' : r > 0.3 ? 'worn' : 'dull';
  }
  edgeName(state){
    return { sharp:'🗡️ Filo: Afilada', worn:'🗡️ Filo: Desgastada', dull:'🗡️ Filo: Embotada' }[state] || '';
  }
  count(key){
    let c=0; for (const s of this.items) if (s && s.key===key) c+=s.n;
    return c;
  }
  take(key, n=1){
    if (this.count(key) < n) return false;
    for (const s of this.items){
      if (s && s.key===key){ const take=Math.min(n, s.n); s.n-=take; n-=take; if(n<=0) break; }
    }
    this.items = this.items.map(s => (s && s.n<=0) ? null : s);
    return true;
  }
  // Mover/intercambiar slots (drag & drop en escritorio = clic origen, clic destino)
  move(from, to){
    if (from===to) return;
    const a = this.items[from], b = this.items[to];
    if (a && b && a.key===b.key && this.maxStack(a.key)>1){
      // fusionar stacks
      const space = this.maxStack(a.key) - b.n;
      const take = Math.min(space, a.n);
      b.n += take; a.n -= take;
      if (a.n<=0) this.items[from]=null;
    } else {
      [this.items[from], this.items[to]] = [b, a];
    }
  }
  // Equipar desde un slot (armadura o amuleto)
  equip(slotIdx){
    const it = this.items[slotIdx];
    if (!it) return false;
    const info = itemInfo(it.key);
    if (!info) return false;
    if (info.cat==='armor'){
      const prev = this.armor;
      this.armor = it.key;
      this.items[slotIdx] = null;
      if (prev) this.add(prev, 1);
      return 'armor';
    }
    if (info.cat==='power' && info.maxhp){
      const prev = this.amulet;
      this.amulet = it.key;
      this.items[slotIdx] = null;
      if (prev) this.add(prev, 1);
      return 'amulet';
    }
    return false;
  }
  equippedArmorInfo(){ return this.armor ? itemInfo(this.armor) : null; }
  equippedAmuletInfo(){ return this.amulet ? itemInfo(this.amulet) : null; }
  serialize(){
    return {
      items: this.items.filter(Boolean),
      armor: this.armor, amulet: this.amulet,
    };
  }
  load(data){
    this.items = new Array(this.slots).fill(null);
    if (Array.isArray(data)) data = { items: data };   // compat con F1
    (data.items||[]).forEach((s,i)=>{ if(s && i<this.slots) this.items[i]={key:s.key, n:s.n}; });
    this.armor = data.armor || null;
    this.amulet = data.amulet || null;
  }
}

// ============================================================
// CRAFTEO — estaciones + desbloqueo por nivel + múltiple
// ============================================================
export class Crafting {
  constructor(inventory){ this.inv = inventory; this.station = null; this.level = 1; }
  setStation(s){ this.station = s; }
  setLevel(l){ this.level = l; }
  available(){
    return RECIPES.map((r,i)=>{
      const levelOk = (r.lvl||1) <= this.level;
      const stationOk = r.station===null || r.station===this.station;
      const matsOk = Object.entries(r.need).every(([k,n]) => this.inv.count(k) >= n);
      return { ...r, idx:i, levelOk, stationOk, matsOk,
               ok: levelOk && stationOk && matsOk };
    });
  }
  craft(idx){
    const r = RECIPES[idx];
    if (!r) return false;
    if ((r.lvl||1) > this.level) return false;
    if (r.station!==null && r.station!==this.station) return false;
    if (!Object.entries(r.need).every(([k,n]) => this.inv.count(k) >= n)) return false;
    for (const [k,n] of Object.entries(r.need)) this.inv.take(k, n);
    this.inv.add(r.out, r.n);
    return true;
  }
  // craftea todo lo posible (shift-click / long-press)
  craftAll(idx){
    let made = 0;
    while (this.craft(idx)) made++;
    return made;
  }
}

// ============================================================
// GUARDADO — 3 ranuras + saveVersion + export/import
// ============================================================
const SAVE_PREFIX = 'rotten_empire_v2_slot';
const OPTIONS_KEY = 'rotten_empire_v2_options';
const RECORD_KEY  = 'rotten_empire_v2_record';
export const SAVE_VERSION = 4; // F4: narrativa (flags, quests, rep, memorias, actos)

export const Save = {
  key(slot){ return `${SAVE_PREFIX}${slot}`; },
  has(slot=1){
    try { return !!localStorage.getItem(this.key(slot)); } catch { return false; }
  },
  anySlot(){
    for (let s=1;s<=3;s++) if (this.has(s)) return s;
    return 0;
  },
  // preview para el menú de ranuras
  preview(slot){
    try {
      const s = JSON.parse(localStorage.getItem(this.key(slot)));
      if (!s) return null;
      return { level: s.level||1, seed: s.seed, playedTime: s.playedTime||0,
               biome: s.zoneName || 'Bosque Marchito', hp: s.hp, maxhp: s.maxhp,
               saveVersion: s.saveVersion||1 };
    } catch { return null; }
  },
  write(slot, state){
    try {
      state.saveVersion = SAVE_VERSION;
      localStorage.setItem(this.key(slot), JSON.stringify(state));
      return true;
    } catch { return false; }
  },
  read(slot){
    try { return JSON.parse(localStorage.getItem(this.key(slot))); } catch { return null; }
  },
  clear(slot){ try { localStorage.removeItem(this.key(slot)); } catch {} },
  // exportar como string JSON (compartir/debug)
  exportSlot(slot){
    const s = this.read(slot);
    return s ? JSON.stringify(s) : null;
  },
  importSlot(slot, jsonStr){
    try {
      const s = JSON.parse(jsonStr);
      if (!s || typeof s.seed !== 'string') return false;
      this.write(slot, s);
      return true;
    } catch { return false; }
  },
  record(){ try { return JSON.parse(localStorage.getItem(RECORD_KEY)) || { score:0, level:1 }; } catch { return { score:0, level:1 }; } },
  setRecord(score, level){
    try {
      const cur = this.record();
      if (score > (cur.score||0)) localStorage.setItem(RECORD_KEY, JSON.stringify({ score, level }));
    } catch {}
  },
};

// ============================================================
// OPCIONES (persisten entre sesiones)
// ============================================================
export const DEFAULT_OPTIONS = {
  musicVol: 0.6, sfxVol: 0.9,
  joySens: 1.0,          // sensibilidad del joystick
  btnScale: 1.0,         // tamaño de botones móviles
  hunger: true,          // toggle de hambre
  showFps: false,
};
export class Options {
  constructor(){
    this.data = { ...DEFAULT_OPTIONS };
    try {
      const s = JSON.parse(localStorage.getItem(OPTIONS_KEY));
      if (s) Object.assign(this.data, s);
    } catch {}
  }
  get(k){ return this.data[k]; }
  set(k,v){ this.data[k]=v; this.save(); }
  save(){
    try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.data)); } catch {}
  }
}

// ============================================================
// AUDIO — síntesis WebAudio (sin assets) + volúmenes
// ============================================================
export class AudioSys {
  constructor(options){
    this.ctx=null; this.enabled=true; this.musicT=0;
    this.options = options; // {musicVol, sfxVol}
    this.musicOn = true;
    this.menuMusicEl = null;   // F6.2: <audio> con la música épica del menú
  }
  // F6.2: música épica del menú (data:URI en CSS var --menu-music).
  // loop=true; arranca tras interacción del usuario (autoplay policy).
  startMenuMusic(){
    if (!this.enabled || this.menuMusicEl){ return; }
    try {
      const css = getComputedStyle(document.documentElement);
      let uri = css.getPropertyValue('--menu-music') || '';
      uri = uri.trim().replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
      if (!uri || !uri.startsWith('data:')) return;
      const el = new Audio(uri);
      el.loop = true;
      el.volume = Math.min(1, (this.options?.get?.('musicVol') ?? 0.6) * 0.9);
      this.menuMusicEl = el;
      el.play().catch(()=>{ /* se reitenta al primer toque */ });
    } catch { /* sin audio disponible */ }
  }
  // cortar la música del menú (al empezar a jugar / pausar el navegador)
  stopMenuMusic(){
    if (!this.menuMusicEl) return;
    try {
      this.menuMusicEl.pause();
      this.menuMusicEl.currentTime = 0;
    } catch { /* noop */ }
  }
  // reanudar si el navegador bloqueó el autoplay (llamar en cada interacción en menú)
  retryMenuMusic(){
    if (this.menuMusicEl && this.menuMusicEl.paused && this.enabled){
      this.menuMusicEl.play().catch(()=>{ /* noop */ });
    }
  }
  menuMusicPlaying(){
    return !!(this.menuMusicEl && !this.menuMusicEl.paused && !this.menuMusicEl.ended);
  }
  ensure(){
    if (!this.ctx){
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch { this.enabled=false; }
    }
    if (this.ctx && this.ctx.state==='suspended') this.ctx.resume();
    return this.ctx;
  }
  tone(f0, f1, dur, type='square', vol=.15, when=0){
    const ctx = this.ensure(); if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type=type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1!==f0) o.frequency.exponentialRampToValueAtTime(Math.max(30,f1), t0+dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0+dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0+dur+.02);
  }
  play(def){
    if (!this.enabled || !def) return;
    const vol = (this.options?.get?.('sfxVol') ?? 1);
    if (def.seq){ def.seq.forEach((f,i)=> this.tone(f, f, def.dur, def.type, def.vol*vol, i*def.dur*0.9)); }
    else this.tone(def.f, def.slide ?? def.f, def.dur, def.type, def.vol*vol);
  }
  // Música ambiente procedural por bioma (escala del contrato biomas.js).
  // F3.5: al cambiar de bioma, la nueva escala entra con una rampa suave de volumen
  // (crossfade sintético: las notas nuevas suenan más flojas al principio).
  music(dt, biomeDef){
    if (!this.enabled || !this.musicOn || !this.ctx) return;
    const mvol = this.options?.get?.('musicVol') ?? 0.6;
    if (mvol <= 0) return;
    const b = biomeDef?.music || { scale:[220, 261.6, 293.7, 349.2, 392, 440, 523.2], t:.65 };
    // ¿cambio de bioma? → reiniciar rampa de entrada
    if (this._musicBiome !== biomeDef){
      this._musicBiome = biomeDef;
      this._musicFade = 0;          // 0 → 1 en ~2.5 s
      this._musicPrevDef = this._lastDef || null; // para nota de despedida
    }
    this._lastDef = biomeDef;
    if (this._musicFade < 1) this._musicFade = Math.min(1, this._musicFade + dt/2.5);
    const fade = this._musicFade;
    this.musicT -= dt;
    if (this._musicPrevDef && this._musicFade < 1){
      // nota ocasional del bioma anterior, apagándose
      const pb = this._musicPrevDef.music;
      if (pb && Math.random() < dt/(pb.t*3)){
        const f = pb.scale[Math.floor(Math.random()*pb.scale.length)];
        this.tone(f, f, .6, 'sine', .04*mvol*(1-fade));
      }
    }
    if (this.musicT <= 0){
      this.musicT = b.t;
      const f = b.scale[Math.floor(Math.random()*b.scale.length)];
      this.tone(f, f, .5, 'sine', .05*mvol*fade);
      if (Math.random()<.4) this.tone(f*2, f*2, .35, 'sine', .025*mvol*fade, .12);
    }
  }
}

// ============================================================
// TOASTS
// ============================================================
export function toast(msg, ms=2200){
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className='toast'; el.textContent = msg;
  box.appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transition='opacity .3s'; setTimeout(()=>el.remove(), 320); }, ms);
  while (box.children.length > 4) box.firstChild.remove();
}
