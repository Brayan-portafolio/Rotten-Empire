// ============================================================
// ROTTEN EMPIRE — Fase 3 · main.js
// Bucle principal, estado, HUD, paneles (mochila/crafteo/opciones/slots),
// stats de nivel, 12 biomas data-driven, spawn con pesos, clima,
// entryLines, audio por bioma y guardado multirranura
// ============================================================
import { T, TILE_DEF, ITEMS, RECIPES, itemInfo, SFX, ENEMY_DEF, LOOT, RARITY_COLORS } from './data.js';
import { BIOMES, BIOME_ORDER, pickWeighted } from './biomas.js';
import { CRITTERS } from './critters.js';
import { World, TILE } from './world.js';
import { Player, Enemy, Critter, Particles, FloatTexts, moveCollide } from './entities.js';
import { Inventory, Crafting, Save, AudioSys, Options, SAVE_VERSION, toast } from './systems.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { clamp, xpForLevel, fmt, fmtTime, statsForLevel, abilitiesForLevel, ABILITIES } from './utils.js';

// ---------- DOM ----------
const $ = id => document.getElementById(id);
const canvas = $('game');

// ---------- MÓVIL: UI táctil ----------
const touchHTML = `
  <div id="touch-ui">
    <div id="btn-jump" class="tbtn big"><svg viewBox="0 0 24 24"><path d="M12 4 L20 14 H15 V20 H9 V14 H4 Z" fill="#f0e4c8"/></svg></div>
    <div id="btn-attack" class="tbtn"><svg viewBox="0 0 24 24"><path d="M4 20 L14 10 M13 5 l6 6 -4 4 -6-6 z M16 16 l4 4" stroke="#f0e4c8" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-dash" class="tbtn"><svg viewBox="0 0 24 24"><path d="M3 12 h8 M9 6 l6 6 -6 6 M14 6 l6 6 -6 6" stroke="#cfe8ff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <div id="btn-craft" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M14 4 l6 6 -4 4 -6-6 z M4 20 l6-6 M10 14 l4 4" stroke="#f0e4c8" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-bag" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M6 8 h12 l-2 12 H8 z M9 8 V6 a3 3 0 0 1 6 0 v2" stroke="#f0e4c8" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-pet" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M12 21 C5 17 3 12 5.5 9 C8 6.5 11 8 12 10 C13 8 16 6.5 18.5 9 C21 12 19 17 12 21 Z" fill="#ff8aa0"/></svg></div>
  </div>
  <style>
    #touch-ui{ position:fixed; inset:0; pointer-events:none; z-index:50; display:none; }
    #touch-ui.on{ display:block; }
    .tbtn{ position:absolute; width:64px; height:64px; border-radius:50%;
      background:rgba(20,15,8,.55); border:2px solid rgba(150,120,60,.6);
      display:flex; align-items:center; justify-content:center; pointer-events:auto;
      touch-action:none; }
    .tbtn svg{ width:30px; height:30px; }
    .tbtn.small{ width:44px; height:44px; } .tbtn.small svg{ width:20px; height:20px; }
    .tbtn:active{ background:rgba(80,60,20,.7); }
    #btn-jump{ right:calc(18px + env(safe-area-inset-right)); bottom:calc(16px + env(safe-area-inset-bottom)); width:76px; height:76px; }
    #btn-attack{ right:calc(104px + env(safe-area-inset-right)); bottom:calc(38px + env(safe-area-inset-bottom)); }
    #btn-dash{ right:calc(30px + env(safe-area-inset-right)); bottom:calc(104px + env(safe-area-inset-bottom)); width:52px; height:52px; }
    #btn-craft{ right:calc(150px + env(safe-area-inset-right)); bottom:calc(10px + env(safe-area-inset-bottom)); }
    #btn-bag{ right:calc(150px + env(safe-area-inset-right)); bottom:calc(62px + env(safe-area-inset-bottom)); }
    #btn-pet{ right:calc(200px + env(safe-area-inset-right)); bottom:calc(10px + env(safe-area-inset-bottom)); }
    #joy-indicator{ position:fixed; width:92px; height:92px; border-radius:50%; border:2px solid rgba(150,120,60,.5);
      background:rgba(20,15,8,.35); pointer-events:none; z-index:34; display:none; }
    #joy-knob{ position:fixed; width:40px; height:40px; border-radius:50%; background:rgba(240,228,200,.8);
      border:2px solid rgba(120,90,40,.8); pointer-events:none; z-index:34; display:none; }
  </style>`;
document.body.insertAdjacentHTML('beforeend', touchHTML);

// ---------- GAME ----------
class Game {
  constructor(){
    this.renderer = new Renderer(canvas);
    this.options = new Options();
    this.audio = new AudioSys(this.options);
    this.input = new Input(canvas, this);
    this.state = 'menu';   // menu | play | pause | dead | bag | craft | options | slots
    this.time = 0; this.playedTime = 0;
    this.autosaveT = 0;
    this.particles = new Particles();
    this.floatTexts = new FloatTexts();
    this.curSlot = 1;
    this.seed = null;
    this.biome = 'reino_natal';
    this.zoneName = 'Ruinas de tu Reino';
    this.buildHotbarDOM();
    this.bindUI();
    this.applyBtnScale();
    this.updateRecordLabel();
    this.checkOrientation();
    addEventListener('resize', ()=>{ this.checkOrientation(); });
  }

  // ---------- ORIENTACIÓN MÓVIL ----------
  checkOrientation(){
    const vertical = innerHeight > innerWidth && innerWidth < 820;
    $('rotate-overlay').style.display = vertical ? 'flex' : 'none';
  }

  applyBtnScale(){
    const s = this.options.get('btnScale') || 1;
    document.getElementById('touch-ui')?.style.setProperty('--btn-scale', s);
    // aplicar escala con transform a cada botón
    for (const id of ['btn-jump','btn-attack','btn-dash','btn-craft','btn-bag','btn-pet']){
      const el = document.getElementById(id);
      if (el) el.style.transform = `scale(${s})`;
    }
  }

  // ---------- FLUJO DE PARTIDA ----------
  newGame(seedStr, slot=1){
    this.curSlot = slot;
    this.seed = seedStr || String(Math.floor(Math.random()*1e9));
    this.world = new World(this.seed);
    this.player = new Player(this.world.spawnX, this.world.spawnY);
    this.inv = new Inventory(9, 27);
    this.crafting = new Crafting(this.inv);
    this.enemies = []; this.critters = []; this.coinsList = []; this.drops = [];
    this.projectiles = []; this.enemyShots = [];
    this.score = 0;
    this.level = 1; this.xp = 0;
    this.selSlot = 0;
    this.skillPts = { fuerza:0, vitalidad:0, agilidad:0 };
    this.availSkillPts = 0;
    this.playedTime = 0;
    this.cam = { x:0, y:0 };
    this.mineTile = null;
    this.biome = 'reino_natal';
    this.zoneName = BIOMES.reino_natal.name;
    this._seenBiomes = new Set();
    this.renderer.initWeather();
    this.applyLevelStats();
    this.startPlay(true);
  }

  startPlay(fresh=false){
    this.state = 'play';
    $('menu').classList.remove('on');
    $('hud').classList.add('on');
    $('pause').classList.remove('on');
    $('gameover').classList.remove('on');
    $('bag').classList.remove('on');
    $('craft').classList.remove('on');
    this.updateHearts(); this.updateXpBar(); this.updateHotbar(); this.updateBars();
    this.populateAround(this.player.x, true);
    if (this.input.isMobile) $('touch-ui').classList.add('on');
    $('hunger-bar').style.display = this.options.get('hunger') ? 'block' : 'none';
    $('hud-fps').style.display = this.options.get('showFps') ? 'block' : 'none';
    if (fresh) toast('Despiertas entre las ruinas de tu reino… Pica árboles (click) para empezar.', 3200);
  }

  loadGame(slot){
    const s = Save.read(slot);
    if (!s) return false;
    this.curSlot = slot;
    this.seed = s.seed;
    this.world = new World(this.seed);
    // Migración F2→F3: si el guardado venía de un mundo de otro ancho,
    // los índices de edits ya no corresponden → se descartan (partida intacta, mundo regenerado)
    const saveW = s.worldW || 400; // F2 guardaba mundos de 400 tiles sin worldW
    const editsMap = new Map(Object.entries(s.edits || {}).map(([k,v])=>[+k, v]));
    if (saveW === this.world.w && editsMap.size){
      this.world.applyEdits(editsMap);
    } else if (editsMap.size){
      toast('⚠ Guardado antiguo: el mundo se regeneró con el nuevo layout', 2600);
    }
    this.player = new Player(s.px, s.py);
    Object.assign(this.player, { hp:s.hp, maxhp:s.maxhp, coins:s.coins||0, hunger:s.hunger??100, stam:s.stam??100 });
    this.inv = new Inventory(9, 27);
    this.inv.load(s.inv);
    this.crafting = new Crafting(this.inv);
    this.enemies=[]; this.critters=[]; this.coinsList=[]; this.drops=[];
    this.projectiles=[]; this.enemyShots=[];
    this.score = s.score||0;
    this.level = s.level||1; this.xp = s.xp||0;
    this.selSlot = s.sel ?? 0;
    this.skillPts = s.skillPts || { fuerza:0, vitalidad:0, agilidad:0 };
    this.availSkillPts = s.availSkillPts || 0;
    this.playedTime = s.playedTime || 0;
    this.cam = { x:s.camx||0, y:s.camy||0 };
    this.mineTile = null;
    this._seenBiomes = new Set([s.biomeSeen||[]].flat());
    this.renderer.initWeather();
    this.applyLevelStats();
    this.world.checkpoint = s.checkpoint || { x:this.world.spawnX, y:this.world.spawnY };
    this.biome = this.world.biomeAt(Math.floor(s.px/TILE), Math.floor(s.py/TILE));
    this.zoneName = (BIOMES[this.biome]||BIOMES.bosque).name;
    this.startPlay();
    toast('Partida cargada', 1600);
    return true;
  }

  saveGame(silent=false){
    if (!this.world || !this.player) return;
    const state = {
      saveVersion: SAVE_VERSION,
      seed: this.seed,
      worldW: this.world.w,               // F3: ancho para migraciones futuras
      edits: this.world.edits ? Object.fromEntries(this.world.edits) : {},
      px: this.player.x, py: this.player.y,
      hp: this.player.hp, maxhp: this.player.maxhp,
      coins: this.player.coins, stam: this.player.stam, hunger: this.player.hunger,
      inv: this.inv.serialize(),
      score: this.score, level: this.level, xp: this.xp,
      sel: this.selSlot, camx:this.cam.x, camy:this.cam.y,
      skillPts: this.skillPts, availSkillPts: this.availSkillPts,
      playedTime: this.playedTime,
      checkpoint: this.world.checkpoint,
      zoneName: this.zoneName,
      biomeSeen: [...(this._seenBiomes||[])],
    };
    const ok = Save.write(this.curSlot, state);
    if (!silent){
      if (ok) toast('✔ Partida guardada', 1400);
      else toast('⚠ No se pudo guardar', 2200);
    }
    return ok;
  }

  // ---------- MONEDAS / DROPS ----------
  spawnCoins(x,y,n){
    for (let i=0;i<n;i++) this.coinsList.push({ x, y, vx:(Math.random()-.5)*120, vy:-120-Math.random()*80, t:0 });
  }
  spawnDrop(x,y,key,n=1){
    this.drops.push({ x, y, vx:(Math.random()-.5)*60, vy:-100, key, n, t:0 });
  }

  // ---------- STATS DE NIVEL ----------
  applyLevelStats(){
    const p = this.player;
    p.power = {};
    for (const ab of abilitiesForLevel(this.level)) p.power[ab] = true;
    // amuleto: +vida máxima
    const amulet = this.inv?.equippedAmuletInfo();
    p.applyStats(this.level, this.skillPts, this.inv?.equippedArmorInfo(), !!amulet);
    this.crafting.setLevel(this.level);
  }

  // ---------- HUD ----------
  buildHotbarDOM(){
    const hb = $('hotbar');
    hb.innerHTML = '';
    for (let i=0;i<9;i++){
      const s = document.createElement('div');
      s.className='slot'; s.dataset.i=i;
      s.innerHTML = `<span class="key">${i+1}</span><span class="ic"></span><span class="qty"></span>`;
      s.addEventListener('pointerdown', e=>{ e.stopPropagation(); this.selectSlot(i); });
      hb.appendChild(s);
    }
  }
  selectSlot(i){
    this.selSlot = clamp(i,0,8);
    this.updateHotbar(); this.audio.play(SFX.ui);
  }
  scrollSlot(d){ this.selectSlot((this.selSlot + d + 9) % 9); }
  updateHotbar(){
    const hb = $('hotbar').children;
    for (let i=0;i<9;i++){
      const el = hb[i], it = this.inv.items[i];
      el.classList.toggle('sel', i===this.selSlot);
      const ic = el.querySelector('.ic'), qty = el.querySelector('.qty');
      if (it){
        const info = itemInfo(it.key);
        ic.textContent = info ? info.icon : '?';
        qty.textContent = it.n > 1 ? it.n : '';
      } else { ic.textContent=''; qty.textContent=''; }
    }
  }
  updateHearts(){
    const box = $('hearts');
    const hp4 = Math.ceil(this.player.hp / (this.player.maxhp/5));
    let html = '';
    for (let i=0;i<5;i++){
      const full = i < hp4;
      html += `<svg viewBox="0 0 18 18" class="heart"><path d="M9 16 C2 11 1 6.5 3.5 4 C5.5 2 8 3 9 5 C10 3 12.5 2 14.5 4 C17 6.5 16 11 9 16 Z"
        fill="${full?'#e0483a':'#3a2a26'}" stroke="#1a0f0d" stroke-width="1"/></svg>`;
    }
    box.innerHTML = html;
  }
  updateXpBar(){
    const prev = this.level>1 ? xpForLevel(this.level) : 0;
    const cur = xpForLevel(this.level+1);
    const pct = clamp((this.xp - prev) / (cur - prev) * 100, 0, 100);
    $('xp-fill').style.width = pct + '%';
    $('lvl-chip').innerHTML = `Nv ${this.level}<small>+${this.player?.def||0}</small>`;
  }
  updateBars(){
    $('stam-fill').style.width = (this.player.stam / this.player.maxstam * 100) + '%';
    if (this.options.get('hunger')) $('hunger-fill').style.width = this.player.hunger + '%';
    $('coins-num').textContent = fmt(this.player?.coins||0);
  }
  updateBiomeChip(){
    const b = BIOMES[this.biome] || BIOMES.bosque;
    $('zone-chip').textContent = `${b.name} · T${b.tier}`;
    $('hud-biome').textContent = b.name;
    $('hud-biome').classList.add('show');
    clearTimeout(this._biomeT);
    this._biomeT = setTimeout(()=> $('hud-biome').classList.remove('show'), 2600);
    // entryLine narrativa al entrar por primera vez en un bioma
    if (b.entryLine && !this._seenBiomes) this._seenBiomes = new Set();
    if (b.entryLine && !this._seenBiomes.has(this.biome)){
      this._seenBiomes.add(this.biome);
      toast(`✦ ${b.entryLine}`, 4200);
      this.sfx('level');
    }
  }

  // ---------- XP / NIVEL ----------
  gainXP(n){
    if (this.level >= 100){ this.xp += n; return; }
    this.xp += n;
    this.score += n * 2;
    let leveled = false;
    while (this.level < 100 && this.xp >= xpForLevel(this.level+1)){
      this.level++;
      leveled = true;
      this.showLevelUp();
      // punto de habilidad cada 5 niveles
      if (this.level % 5 === 0) this.availSkillPts++;
    }
    if (leveled){
      this.applyLevelStats();
      this.audio.play(SFX.level);
      this.updateHearts();
    }
    this.updateXpBar();
  }

  showLevelUp(){
    const ab = ABILITIES.find(a => a.lvl === this.level);
    $('lu-lvl').textContent = `¡Nivel ${this.level}!`;
    $('lu-abil').textContent = ab ? `${ab.icon} Desbloqueado: ${ab.name} — ${ab.desc}` : '';
    $('lu-skill').textContent = (this.level % 5 === 0)
      ? `+1 punto de habilidad (total: ${this.availSkillPts+1}) — gástalo en la mochila`
      : '';
    $('levelup').classList.add('on');
    clearTimeout(this._luT);
    this._luT = setTimeout(()=> $('levelup').classList.remove('on'), ab ? 3200 : 1800);
  }

  spendSkillPoint(stat){
    if (this.availSkillPts <= 0) return false;
    if (!['fuerza','vitalidad','agilidad'].includes(stat)) return false;
    this.skillPts[stat]++;
    this.availSkillPts--;
    this.applyLevelStats();
    this.updateHearts(); this.updateXpBar();
    this.audio.play(SFX.craft);
    toast(`+1 ${stat} (total ${this.skillPts[stat]})`, 1600);
    return true;
  }

  // ---------- SPAWN POR BIOMA (pesos data-driven) ----------
  populateAround(px, initial=false){
    const range = initial ? 900 : 480;
    const ptx = Math.floor(px/TILE);
    const curBiome = this.world.biomeAt(ptx, Math.floor(this.player.y/TILE));
    const bDef = BIOMES[curBiome];

    this.enemies = this.enemies.filter(e=>!e.dead && Math.abs(e.x-px)<range*1.8);
    const pUnderground = this.world.isUnderground(px/TILE, Math.floor(this.player.y/TILE));
    const wantEnemies = pUnderground ? 5 : 6;
    if (this.enemies.length < wantEnemies){
      for (let i=this.enemies.length; i<wantEnemies; i++){
        const side = Math.random()<.5?-1:1;
        const ex = px + side * (280 + Math.random()*(range-280));
        const tx = clamp(Math.floor(ex/TILE), 2, this.world.w-3);
        if (Math.abs(tx - px/TILE) < 12) continue;
        // 1) posición de spawn según entorno (cueva vs superficie)
        let sx2 = null, sy2 = null;
        if (pUnderground){
          if (Math.random()<.3){ // volador de cueva
            sx2 = tx; sy2 = Math.floor(this.world.h*0.5 + Math.random()*this.world.h*0.25);
            if (this.world.get(sx2,sy2)!==T.AIR) { sx2=null; }
          } else {
            for (let k=0;k<24;k++){
              const cy = Math.floor(this.world.h*0.45 + Math.random()*this.world.h*0.4);
              if (this.world.get(tx,cy)===T.AIR && this.world.solid(tx,cy+1)){ sx2=tx; sy2=cy; break; }
            }
          }
        } else {
          const srf = this.world.surfaceY(tx);
          if (this.world.get(tx, srf-1)===T.AIR){ sx2=tx; sy2=srf-1; }
        }
        if (sx2===null) continue;
        // 2) bioma por punto de spawn real → pool con pesos
        const spawnBiome = this.world.biomeAt(sx2, sy2);
        const poolHere = BIOMES[spawnBiome]?.enemies || BIOMES.bosque.enemies;
        // filtro por nivel del jugador: enemigos con minLevel superior no aparecen
        const pick = pickWeighted(poolHere, Math.random, e => {
          const def = ENEMY_DEF[e.id];
          return def && (e.minLevel===undefined || this.level >= e.minLevel);
        });
        if (!pick) continue;
        const typeHere = pick.id;
        const defHere = ENEMY_DEF[typeHere];
        // voladores flotan 2 tiles sobre la posición
        const ey = defHere.ai==='flyer' ? (sy2-2)*TILE : sy2*TILE;
        this.enemies.push(new Enemy(typeHere, sx2*TILE, ey));
      }
    }
    // critters del bioma (pesos)
    this.critters = this.critters.filter(c=>!c.dead && Math.abs(c.x-px)<range*1.8);
    if (this.critters.length < 3 && Math.random()<.6){
      const pool = bDef.critters;
      const cpick = pickWeighted(pool);
      if (cpick && CRITTERS[cpick.id]){
        const type = cpick.id;
        const side = Math.random()<.5?-1:1;
        const cx = clamp(Math.floor((px + side*(200+Math.random()*range))/TILE), 2, this.world.w-3);
        const sy = this.world.surfaceY(cx);
        if (!pUnderground && this.world.get(cx,sy-1)===T.AIR)
          this.critters.push(new Critter(type, cx*TILE, (sy-1)*TILE));
        else if (pUnderground && this.world.get(cx,sy)===T.AIR)
          this.critters.push(new Critter(type, cx*TILE, sy*TILE));
      }
    }
  }

  // ---------- APUNTADO ----------
  targetTile(){
    const p = this.player;
    let wx, wy;
    if (this.input.isMobile || !this.input.mouseActive){
      wx = p.x + p.face*22; wy = p.y + 4;
    } else {
      const r = canvas.getBoundingClientRect();
      wx = this.input.mouseX * (this.renderer.w / r.width) + this.cam.x;
      wy = this.input.mouseY * (this.renderer.h / r.height) + this.cam.y;
    }
    const tool = this.selectedTool();
    const reach = ((tool?.range ?? 3) * TILE) * 1.15;
    const d = Math.hypot(wx-p.x, wy-p.y);
    if (d > reach){
      const a = Math.atan2(wy-p.y, wx-p.x);
      wx = p.x + Math.cos(a)*reach; wy = p.y + Math.sin(a)*reach;
    }
    return { tx: Math.floor(wx/TILE), ty: Math.floor(wy/TILE), wx, wy };
  }
  selectedTool(){
    const it = this.inv.items[this.selSlot];
    if (!it) return null;
    const info = itemInfo(it.key);
    return info && info.cat==='tool' ? info : null;
  }
  selectedItem(){ return this.inv.items[this.selSlot]; }

  // ---------- MINAR ----------
  mine(dt){
    const p = this.player;
    const {tx,ty} = this.targetTile();
    if (!this.world.inBounds(tx,ty)) return;
    const t = this.world.get(tx,ty);
    const d = TILE_DEF[t];
    if (t===T.AIR || d.hard===Infinity){ this.mineTile = null; return; }
    const tool = this.selectedTool();
    const isPick = tool ? tool.icon==='⛏️' : false;
    const toolTier = tool && isPick ? tool.tier ?? 0 : 0;
    if ((d.tool||0) > toolTier){
      if (!this._toolWarnT || this.time - this._toolWarnT > 3){
        this._toolWarnT = this.time;
        toast(`⚠ Necesitas un pico de ${['','piedra','hierro','hierro',''][Math.min(d.tool,4)]||'mejor'} para ${d.name}`);
        this.audio.play(SFX.error);
      }
      return;
    }
    const speed = (isPick ? tool.speed : 0.8) * (p.power.wrath ? 1.15 : 1);
    if (!this.mineTile || this.mineTile.x!==tx || this.mineTile.y!==ty){
      this.mineTile = { x:tx, y:ty, progress:0, hp: d.hp };
    }
    this.mineTile.hp -= 26 * speed * dt;
    this.player.attackCd = Math.max(this.player.attackCd, 0.15);
    if (Math.random()<.3){
      this.audio.play(SFX.mine);
      this.particles.burst(tx*TILE+8, ty*TILE+8, 2, d.spark || '#a89878', 50);
    }
    this.mineTile.progress = 1 - this.mineTile.hp / d.hp;
    if (this.mineTile.hp <= 0){
      this.breakTile(tx,ty);
      this.mineTile = null;
      this.gainXP(1); // XP por minar
    }
  }

  breakTile(tx,ty){
    const t = this.world.get(tx,ty);
    const d = TILE_DEF[t];
    if (t===T.AIR) return;
    this.world.set(tx,ty,T.AIR);
    this.world.recordEdit(tx,ty,T.AIR);
    this.audio.play(SFX.break);
    this.particles.burst(tx*TILE+8, ty*TILE+8, 10, d.spark || d.col, 90);
    if (d.drop && (d.chance===undefined || Math.random() < d.chance)){
      let n = 1;
      if (d.n) n = d.n[0] + Math.floor(Math.random()*(d.n[1]-d.n[0]+1));
      this.spawnDrop(tx*TILE+8, ty*TILE+8, d.drop, n);
    }
    this.updateStationNear();
  }

  place(){
    const it = this.selectedItem();
    if (!it) return;
    const info = itemInfo(it.key);
    if (!info || info.cat!=='tile') return;
    const p = this.player;
    const {tx,ty} = this.targetTile();
    if (!this.world.inBounds(tx,ty)) return;
    if (this.world.get(tx,ty)!==T.AIR) return;
    const px0=p.x-p.w/2, px1=p.x+p.w/2, py0=p.y-p.h/2, py1=p.y+p.h/2;
    const tileId = parseInt(info.id);
    const tileDefHere = TILE_DEF[tileId];
    if (tx*TILE < px1 && (tx+1)*TILE > px0 && ty*TILE < py1 && (ty+1)*TILE > py0 && tileDefHere && tileDefHere.solid) return;
    this.world.set(tx,ty,tileId);
    this.world.recordEdit(tx,ty,tileId);
    this.inv.take(it.key, 1);
    this.audio.play(SFX.place);
    this.particles.burst(tx*TILE+8, ty*TILE+8, 3, '#fff', 30);
    this.updateHotbar();
    // fogata colocada → checkpoint
    if (tileDefHere && tileDefHere.checkpoint){
      this.world.checkpoint = { x: tx*TILE+8, y: ty*TILE-14 };
      toast('🏕️ Punto de control establecido', 1800);
    }
    this.updateStationNear();
  }

  // ---------- ESTACIONES ----------
  updateStationNear(){
    const p = this.player;
    let station = null;
    const r = 3;
    const ptx = Math.floor(p.x/TILE), pty = Math.floor(p.y/TILE);
    for (let dy=-r; dy<=r; dy++) for (let dx=-r; dx<=r; dx++){
      const st = TILE_DEF[this.world.get(ptx+dx, pty+dy)]?.station;
      if (st) station = st;
    }
    this.crafting.setStation(station);
    if (station && station!==this._lastStation){
      this._lastStation = station;
      const names = { craft:'Mesa de trabajo', smelt:'Horno', forge:'Yunque' };
      toast(`🛠️ ${names[station]} disponible (C)`, 1800);
    } else if (!station) this._lastStation = null;
  }

  // ---------- COMBATE ----------
  attack(){
    const p = this.player;
    if (p.attackCd > 0) return;
    const it = this.selectedItem();
    const info = it ? itemInfo(it.key) : null;
    const isWeapon = info && info.cat==='tool' && info.kb;
    const wrathMul = p.power.wrath ? 1.15 : 1;
    if (info && info.ranged){
      // arco: consume flechas
      if (this.inv.count('mat:arrow') <= 0){
        if (!this._arrowWarnT || this.time - this._arrowWarnT > 2){ this._arrowWarnT = this.time; toast('⚠ Sin flechas'); this.audio.play(SFX.error); }
        return;
      }
      p.attackCd = 0.5;
      this.inv.take('mat:arrow', 1);
      this.updateHotbar();
      this.audio.play(SFX.shot);
      this.projectiles.push({ x:p.x, y:p.y-4, vx:p.face*320, vy:-40, t:0, dmg:Math.round((info.dmg + p.dmgBonus)*wrathMul) });
      return;
    }
    p.attackCd = 0.35;
    const baseDmg = isWeapon ? info.dmg : (info && info.cat==='tool' ? info.dmg : 4);
    const dmg = Math.round((baseDmg + p.dmgBonus) * wrathMul);
    const kb = isWeapon ? info.kb : 3;
    const hx = p.x + p.face*14, hy = p.y;
    let hitAny = false;
    for (const e of this.enemies){
      if (e.dead) continue;
      if (Math.hypot(e.x-hx, e.y-hy) < 26){
        e.hurt(dmg, kb, p.x, this);
        hitAny = true;
      }
    }
    if (hitAny) this.audio.play(SFX.hit);
    this.swingT = 0.18;
  }

  mobileAttack(){
    const p = this.player;
    const near = this.enemies.some(e=>!e.dead && Math.hypot(e.x-p.x,e.y-p.y) < 42);
    if (near) this.attack();
  }

  spawnEnemyShot(x, y, vx, vy, dmg, fromType){
    this.enemyShots.push({ x, y, vx, vy, t:0, dmg, from:fromType });
  }

  // ---------- INTERACCIÓN (acariciar / recoger) ----------
  interact(){
    const p = this.player;
    // 1) acariciar critter cercano
    for (const c of this.critters){
      if (!c.dead && Math.hypot(c.x-p.x, c.y-p.y) < 30){
        c.pet(this);
        return;
      }
    }
    // 2) recoger drops cercanos
    let took = false;
    for (const dr of this.drops){
      if (Math.hypot(dr.x-p.x, dr.y-p.y) < 34){
        if (this.inv.add(dr.key, dr.n)){
          dr.dead = true;
          this.audio.play(SFX.coin);
          this.updateHotbar();
          toast(`+${dr.n} ${itemInfo(dr.key)?.name||''}`, 1200);
          took = true;
        }
      }
    }
    if (took) this.drops = this.drops.filter(d=>!d.dead);
  }

  // comer desde la hotbar (F)
  eatSelected(){
    const it = this.selectedItem();
    if (!it) return;
    const info = itemInfo(it.key);
    if (!info || info.cat!=='food'){ toast('Eso no se puede comer 🤢', 1400); return; }
    if (this.player.eatCd > 0) return;
    this.player.eatCd = 0.8;
    this.inv.take(it.key, 1);
    this.player.eat(info, this);
    this.audio.play(SFX.eat);
    this.floatTexts.add(this.player.x, this.player.y-18, `+${info.heal}♥`, '#8ad04a');
    this.updateHotbar(); this.updateBars();
  }

  // ---------- MUERTE / RESPAWN ----------
  onPlayerDeath(){
    Save.setRecord(this.score, this.level);
    $('go-score').textContent = fmt(this.score);
    $('go-lvl').textContent = this.level;
    this.state = 'dead';
    this.saveGame(true); // guardar al morir (F2.7)
    setTimeout(()=>{
      if (this.state==='dead') $('gameover').classList.add('on');
    }, 600);
  }
  respawn(){
    const cp = this.world.checkpoint;
    this.player.x = cp.x; this.player.y = cp.y;
    this.player.vx = this.player.vy = 0;
    this.player.hp = this.player.maxhp;
    this.player.dead = false; this.player.inv = 1.2;
    this.player.ironWillUsed = false;
    this.player.poisonT = 0;
    this.player.stam = this.player.maxstam;
    if (this.options.get('hunger')) this.player.hunger = Math.max(this.player.hunger, 40);
    this.state = 'play';
    $('gameover').classList.remove('on');
    this.updateHearts(); this.updateBars();
    this.enemies = this.enemies.filter(e=>Math.hypot(e.x-cp.x,e.y-cp.y) > 220);
    toast('Regresas al último punto de control', 2000);
  }

  // ---------- PANELES ----------
  togglePause(){
    const from = this.state;
    if (from==='play' || from==='bag' || from==='craft'){
      if (from==='bag') $('bag').classList.remove('on');
      if (from==='craft') $('craft').classList.remove('on');
      this.state='pause';
      $('p-lvl').textContent = this.level;
      $('p-zone').textContent = `${BIOMES[this.biome]?.name ?? '—'} · T${BIOMES[this.biome]?.tier ?? 1}`;
      $('p-seed').textContent = this.seed;
      $('pause').classList.add('on');
      this.saveGame(); // guardar al pausar
    } else if (from==='pause'){
      this.state='play';
      $('pause').classList.remove('on');
    }
  }

  // ----- Mochila -----
  toggleBag(){
    if (this.state==='play'){
      this.state='bag';
      this.bagSel = null;   // slot seleccionado para mover
      this.renderBag();
      $('bag').classList.add('on');
      this.sfx('ui');
    } else if (this.state==='bag'){
      this.state='play';
      $('bag').classList.remove('on');
      this.updateHotbar();
      this.sfx('ui');
    }
  }
  renderBag(){
    const grid = $('bag-grid'), hbRow = $('bag-hotbar-row');
    grid.innerHTML=''; hbRow.innerHTML='';
    // mochila (slots 9..35)
    for (let i=this.inv.hotbarN; i<this.inv.slots; i++) grid.appendChild(this._bagSlot(i, false));
    // hotbar (0..8)
    for (let i=0; i<this.inv.hotbarN; i++) hbRow.appendChild(this._bagSlot(i, true));
    // equipo
    const armor = this.inv.equippedArmorInfo(), amulet = this.inv.equippedAmuletInfo();
    const ea = $('eq-armor'), em = $('eq-amulet');
    ea.innerHTML = armor ? armor.icon : ''; ea.classList.toggle('filled', !!armor);
    em.innerHTML = amulet ? amulet.icon : ''; em.classList.toggle('filled', !!amulet);
    // puntos de habilidad
    const hint = $('bag-equip-hint');
    hint.innerHTML = this.availSkillPts > 0
      ? `<b style="color:#e8b23a;">${this.availSkillPts} punto(s) de habilidad:</b> `
        + `<a href="#" data-skill="fuerza" style="color:#ff9a8a;">+Fuerza</a> · `
        + `<a href="#" data-skill="vitalidad" style="color:#8ad04a;">+Vitalidad</a> · `
        + `<a href="#" data-skill="agilidad" style="color:#7ac0ff;">+Agilidad</a>`
      : `Fuerza ${this.skillPts.fuerza} · Vitalidad ${this.skillPts.vitalidad} · Agilidad ${this.skillPts.agilidad}`;
    hint.querySelectorAll('[data-skill]').forEach(a=>{
      a.addEventListener('click', e=>{ e.preventDefault(); if (this.spendSkillPoint(a.dataset.skill)) this.renderBag(); });
    });
  }
  _bagSlot(i, isHotbar){
    const it = this.inv.items[i];
    const el = document.createElement('div');
    el.className='bag-slot';
    if (this.bagSel === i) el.classList.add('sel-src');
    if (it){
      const info = itemInfo(it.key);
      el.innerHTML = `${info?.icon||'?'}${it.n>1?`<span class="qty">${it.n}</span>`:''}`;
      if (info?.rarity) el.style.borderColor = RARITY_COLORS[info.rarity];
    }
    el.addEventListener('pointerdown', e=>{
      e.stopPropagation();
      this.bagTap(i);
    });
    return el;
  }
  bagTap(i){
    // tap en slot origen → tap destino = mover; tap en item equipable = equipar con doble tap
    if (this.bagSel === null){
      if (this.inv.items[i]){
        this.bagSel = i;
        this._bagTip(i);
      } else this._bagTip(null);
    } else {
      if (this.bagSel === i){
        // doble tap: usar/equipar según tipo
        this._bagUse(i);
        this.bagSel = null;
      } else {
        this.inv.move(this.bagSel, i);
        this.bagSel = null;
        this.sfx('ui');
      }
    }
    this.renderBag();
    this.updateHotbar();
  }
  _bagUse(i){
    const it = this.inv.items[i];
    if (!it) return;
    const info = itemInfo(it.key);
    if (!info) return;
    if (info.cat==='food'){
      this.inv.take(it.key, 1);
      this.player.eat(info, this);
      this.sfx('eat');
      this.floatTexts.add(this.player.x, this.player.y-18, `+${info.heal}♥`, '#8ad04a');
      this.updateBars();
    } else if (info.cat==='armor' || (info.cat==='power' && info.maxhp)){
      const kind = this.inv.equip(i);
      if (kind){
        this.applyLevelStats();
        this.updateHearts();
        this.sfx('craft');
        toast(`Equipado: ${info.name}`, 1500);
      }
    } else {
      // mover a hotbar si está en mochila (acceso rápido)
      if (i >= this.inv.hotbarN){
        for (let h=0; h<this.inv.hotbarN; h++){
          if (!this.inv.items[h]){ this.inv.move(i, h); this.sfx('ui'); break; }
        }
      } else this.selectSlot(i);
    }
  }
  _bagTip(i){
    const tip = $('bag-tip');
    if (i===null || !this.inv.items[i]){ tip.textContent = 'Selecciona un objeto para ver sus detalles.'; return; }
    const it = this.inv.items[i];
    const info = itemInfo(it.key);
    if (!info){ tip.textContent='???'; return; }
    const rar = info.rarity ? `<span class="rar" style="color:${RARITY_COLORS[info.rarity]};">[${info.rarity}]</span>` : '';
    let stats = '';
    if (info.dmg) stats += ` · Daño ${info.dmg}`;
    if (info.kb) stats += ` · Empuje ${info.kb}`;
    if (info.def) stats += ` · Defensa ${info.def}`;
    if (info.heal) stats += ` · Cura ${info.heal}♥`;
    if (info.maxhp) stats += ` · +${info.maxhp} vida máx.`;
    if (info.speed) stats += ` · Vel. minado ×${info.speed}`;
    tip.innerHTML = `<b>${info.icon} ${info.name}</b> ${rar} ×${it.n}${stats}<br><span style="color:#9a8a68;">${info.desc||''}</span>`;
  }

  // ----- Crafteo -----
  toggleCraft(){
    if (this.state==='play' || this.state==='craft'){
      if (this.state==='play'){
        this.state='craft';
        this.renderCraftPanel();
        $('craft').classList.add('on');
        this.sfx('ui');
      } else {
        this.state='play';
        $('craft').classList.remove('on');
        this.sfx('ui');
      }
    }
  }
  // cerrar cualquier panel de juego tocando el fondo oscuro (fuera del panel central)
  backdropClose(){
    if (this.state==='craft') this.toggleCraft();
    else if (this.state==='bag') this.toggleBag();
  }
  renderCraftPanel(){
    const list = $('craft-list');
    const stationNames = { craft:'🛠️ Mesa de trabajo', smelt:'🔥 Horno', forge:'⚒️ Yunque' };
    $('craft-station').innerHTML = `Estación: <b>${this.crafting.station ? stationNames[this.crafting.station] : '✋ A mano'}</b> · Nivel <b>${this.level}</b> — recetas grises necesitan estación o nivel.`;
    list.innerHTML = '';
    const avail = this.crafting.available();
    for (const r of avail){
      const stationBlocked = !r.stationOk;
      const levelBlocked = !r.levelOk;
      const ing = Object.entries(r.need).map(([k,n])=>{
        const have = this.inv.count(k);
        const info = itemInfo(k);
        return `${info?.icon||''} <span class="${have>=n?'have':'miss'}">${info?.name||k} ${have}/${n}</span>`;
      }).join(' + ');
      const outInfo = itemInfo(r.out);
      const row = document.createElement('div');
      row.className='recipe';
      row.style.opacity = (stationBlocked||levelBlocked) ? .55 : 1;
      row.innerHTML = `
        <span class="out">${outInfo?.icon||'❔'}</span>
        <span class="name">${outInfo?.name||r.out}${r.n>1?` ×${r.n}`:''}</span>
        <span class="ing">${ing}${stationBlocked?` <span class="miss">· ${stationNames[r.station]}</span>`:''}${levelBlocked?` <span class="miss">· Nv ${r.lvl}</span>`:''}</span>
        <button ${(!r.ok||stationBlocked||levelBlocked)?'disabled':''} data-idx="${r.idx}">Crear</button>`;
      const btn = row.querySelector('button');
      btn.addEventListener('click', ()=>{
        const made = this.crafting.craft(r.idx);
        if (made){
          this.sfx('craft');
          this.gainXP(2); // XP por craftear
          toast(`✔ ${outInfo?.name} creado`, 1200);
          this.updateHotbar();
          this.renderCraftPanel();
        }
      });
      // long-press / shift-click: craftear todo
      let lpT = null;
      btn.addEventListener('pointerdown', e=>{
        if (btn.disabled) return;
        if (e.shiftKey){ const m = this.crafting.craftAll(r.idx); if (m>0){ toast(`✔ ${m}× ${outInfo?.name}`, 1400); this.gainXP(2*m); this.updateHotbar(); this.renderCraftPanel(); } return; }
        lpT = setTimeout(()=>{
          const m = this.crafting.craftAll(r.idx);
          if (m>0){ this.sfx('craft'); toast(`✔ ${m}× ${outInfo?.name}`, 1400); this.gainXP(2*m); this.updateHotbar(); this.renderCraftPanel(); }
        }, 550);
      });
      btn.addEventListener('pointerup', ()=> clearTimeout(lpT));
      btn.addEventListener('pointerleave', ()=> clearTimeout(lpT));
      list.appendChild(row);
    }
  }

  // ----- Opciones -----
  toggleOptions(){
    if (this.state==='options'){
      const back = this._optReturnTo || 'menu';
      this.state = back;
      $('options').classList.remove('on');
      if (back==='pause') $('pause').classList.add('on');
      if (back==='menu'){ $('menu').classList.add('on'); this.refreshContinueBtn(); }
    } else if (this.state==='menu' || this.state==='pause' || this.state==='play'){
      this._optReturnTo = this.state;
      this.renderOptions();
      $('options').classList.add('on');
      if (this.state==='pause') $('pause').classList.remove('on');
      if (this.state==='menu') $('menu').classList.remove('on');
      this.state = 'options';
    }
  }
  renderOptions(){
    const o = this.options;
    $('opt-music').value = o.get('musicVol')*100;
    $('opt-sfx').value = o.get('sfxVol')*100;
    $('opt-joysens').value = o.get('joySens')*100;
    $('opt-btnscale').value = String(o.get('btnScale'));
    $('opt-hunger').classList.toggle('on', o.get('hunger'));
    $('opt-fps').classList.toggle('on', o.get('showFps'));
  }
  bindOptions(){
    const o = this.options;
    $('opt-music').addEventListener('input', e=> o.set('musicVol', e.target.value/100));
    $('opt-sfx').addEventListener('input', e=> o.set('sfxVol', e.target.value/100));
    $('opt-joysens').addEventListener('input', e=> o.set('joySens', e.target.value/100));
    $('opt-btnscale').addEventListener('change', e=>{ o.set('btnScale', parseFloat(e.target.value)); this.applyBtnScale(); });
    $('opt-hunger').addEventListener('click', ()=>{
      o.set('hunger', !o.get('hunger'));
      $('opt-hunger').classList.toggle('on', o.get('hunger'));
      $('hunger-bar').style.display = o.get('hunger') ? 'block' : 'none';
    });
    $('opt-fps').addEventListener('click', ()=>{
      o.set('showFps', !o.get('showFps'));
      $('opt-fps').classList.toggle('on', o.get('showFps'));
      $('hud-fps').style.display = o.get('showFps') ? 'block' : 'none';
    });
    $('btn-opt-close').addEventListener('click', ()=> this.toggleOptions());
  }

  // ----- Ranuras de guardado -----
  openSlots(){
    this.state = 'slots';
    $('menu').classList.remove('on');
    this.renderSlots();
    $('slots').classList.add('on');
  }
  renderSlots(){
    const list = $('slots-list');
    list.innerHTML = '';
    for (let s=1; s<=3; s++){
      const pv = Save.preview(s);
      const row = document.createElement('div');
      row.className = 'save-slot';
      row.innerHTML = `
        <div class="num">${s}</div>
        <div class="info">${pv
          ? `<b>Nv ${pv.level}</b> · ${pv.biome}<small>Semilla: ${pv.seed} · ${fmtTime(pv.playedTime)} jugadas${pv.saveVersion===1?' · (guardada en F1, migrada)':''}</small>`
          : '<b>Ranura vacía</b><small>Empieza una nueva aventura aquí</small>'}</div>
        ${pv ? `<button class="del" data-del="${s}">Borrar</button>` : ''}`;
      row.addEventListener('click', e=>{
        if (e.target.dataset?.del){ e.stopPropagation(); Save.clear(+e.target.dataset.del); this.renderSlots(); this.refreshContinueBtn(); return; }
        if (pv){ this.loadGame(s); $('slots').classList.remove('on'); }
        else { const seedVal = $('seed-input').value.trim(); this.newGame(seedVal, s); $('slots').classList.remove('on'); }
      });
      list.appendChild(row);
    }
  }
  refreshContinueBtn(){
    const s = Save.anySlot();
    $('btn-continue').disabled = !s;
    if (s) $('btn-continue').textContent = `▶ Continuar partida (ranura ${s})`;
  }

  toggleMobileUI(){
    const el = $('touch-ui');
    el.classList.toggle('on');
  }
  toast(msg, ms){ toast(msg, ms); }   // las entidades llaman game.toast()
  sfx(name){ this.audio.play(SFX[name]); }

  // ---------- UI EVENTS ----------
  bindUI(){
    $('btn-new').addEventListener('click', ()=>{
      const seedVal = $('seed-input').value.trim();
      // ranura: la primera libre, o la 1
      let slot = 1;
      for (let s=1;s<=3;s++) if (!Save.has(s)){ slot=s; break; }
      this.newGame(seedVal, slot);
    });
    $('btn-continue').addEventListener('click', ()=>{
      const s = Save.anySlot();
      if (s && this.loadGame(s)) {} else toast('No hay partida guardada', 1800);
    });
    $('btn-slots').addEventListener('click', ()=> this.openSlots());
    $('btn-slots-close').addEventListener('click', ()=>{
      $('slots').classList.remove('on');
      this.state='menu';
      $('menu').classList.add('on');
      this.refreshContinueBtn();
      this.updateRecordLabel();
    });
    $('btn-slots-export').addEventListener('click', ()=>{
      const json = Save.exportSlot(1);
      if (!json){ toast('Ranura 1 vacía', 1600); return; }
      // descargar como archivo
      const blob = new Blob([json], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'rotten-empire-partida.json';
      a.click();
      toast('📥 Partida exportada (ranura 1)', 2000);
    });
    $('btn-slots-import').addEventListener('click', ()=>{
      const inp = document.createElement('input');
      inp.type='file'; inp.accept='.json,application/json';
      inp.addEventListener('change', ()=>{
        const f = inp.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = ()=>{
          if (Save.importSlot(1, rd.result)){
            toast('✔ Partida importada a ranura 1', 2000);
            this.renderSlots(); this.refreshContinueBtn();
          } else toast('⚠ Archivo de partida no válido', 2200);
        };
        rd.readAsText(f);
      });
      inp.click();
    });
    $('btn-options').addEventListener('click', ()=> this.toggleOptions());
    $('btn-poptions').addEventListener('click', ()=> this.toggleOptions());
    $('btn-resume').addEventListener('click', ()=> this.togglePause());
    $('btn-save').addEventListener('click', ()=> this.saveGame());
    $('btn-tomenu').addEventListener('click', ()=>{
      this.saveGame();
      this.state='menu';
      $('pause').classList.remove('on'); $('hud').classList.remove('on');
      $('menu').classList.add('on');
      this.refreshContinueBtn();
      this.updateRecordLabel();
    });
    $('btn-respawn').addEventListener('click', ()=> this.respawn());
    $('btn-gomenu').addEventListener('click', ()=>{
      $('gameover').classList.remove('on'); $('hud').classList.remove('on');
      $('menu').classList.add('on');
      this.state='menu';
      this.refreshContinueBtn();
      this.updateRecordLabel();
    });
    $('btn-pause').addEventListener('pointerdown', e=>{ e.stopPropagation(); this.togglePause(); });
    $('btn-craft-close').addEventListener('click', ()=> this.toggleCraft());
    $('btn-bag-close').addEventListener('click', ()=> this.toggleBag());
    // tocar el fondo oscuro cierra el panel (los paneles centrales hacen stopPropagation)
    $('craft').addEventListener('pointerdown', e=>{ if (e.target.id==='craft') this.backdropClose(); });
    $('bag').addEventListener('pointerdown', e=>{ if (e.target.id==='bag') this.backdropClose(); });
    $('btn-bag-eat').addEventListener('click', ()=>{
      if (this.bagSel!==null){ this._bagUse(this.bagSel); this.bagSel=null; this.renderBag(); this.updateHotbar(); }
      else this.eatSelected();
    });
    $('btn-bag-equip').addEventListener('click', ()=>{
      if (this.bagSel!==null){
        const kind = this.inv.equip(this.bagSel);
        if (kind){
          this.applyLevelStats(); this.updateHearts(); this.sfx('craft');
          toast(`Equipado (${kind==='armor'?'armadura':'amuleto'})`, 1500);
        } else this.sfx('error');
        this.bagSel=null; this.renderBag(); this.updateHotbar();
      }
    });
    this.bindOptions();
  }
  updateRecordLabel(){
    const r = Save.record();
    $('menu-record').textContent = r.score > 0 ? `${fmt(r.score)} pts · Nv ${r.level}` : '—';
  }

  // ---------- BUCLE ----------
  update(dt){
    this.time += dt;
    // estados sin partida en curso (menú, ranuras) → fondo animado
    if (this.state==='menu' || this.state==='slots'){
      this.drawMenuBG(dt);
      return;
    }
    // paneles superpuestos durante partida (pausa, mochila, crafteo, opciones): congelar mundo
    if (this.state!=='play'){
      if (this.state==='options' && this._optReturnTo==='menu') this.drawMenuBG(dt);
      return;
    }
    this.playedTime += dt;
    this._fpsAcc = (this._fpsAcc||0)+1;
    this._fpsT = (this._fpsT||0)+dt;
    if (this._fpsT >= 1){
      if (this.options.get('showFps')) $('hud-fps').textContent = `${Math.round(this._fpsAcc/this._fpsT)} fps`;
      this._fpsAcc=0; this._fpsT=0;
    }

    const p = this.player;
    const input = this.input.poll();
    p.update(dt, input, this.world, this);

    // acciones
    const btnAttackHeld = this.input.btns.attack || this.input.mouseDown;
    if (btnAttackHeld){
      const near = this.enemies.some(e=>!e.dead && Math.hypot(e.x-p.x,e.y-p.y) < 42 && Math.abs(e.y-p.y)<26);
      if (near) this.attack();
      else this.mine(dt);
    }
    if (this.input.rightDown) this.place();
    if (this.input.keys['KeyE']) this.interact();

    // monedas
    for (const c of this.coinsList){
      c.t += dt; c.vy += 500*dt;
      c.x += c.vx*dt; c.y += c.vy*dt;
      if (this.world.solid(Math.floor(c.x/TILE), Math.floor((c.y+4)/TILE))){ c.y = Math.floor((c.y+4)/TILE)*TILE - 4; c.vy = 0; c.vx*=.9; }
      if (Math.hypot(c.x-p.x, c.y-p.y) < 18){
        c.dead = true; p.coins++; this.score += 5;
        this.audio.play(SFX.coin);
        this.updateBars();
      }
    }
    this.coinsList = this.coinsList.filter(c=>!c.dead && c.t < 20);

    // drops
    for (const dr of this.drops){
      dr.t += dt; dr.vy += 500*dt;
      dr.x += dr.vx*dt; dr.y += dr.vy*dt;
      if (this.world.solid(Math.floor(dr.x/TILE), Math.floor((dr.y+4)/TILE))){ dr.y = Math.floor((dr.y+4)/TILE)*TILE - 4; dr.vy=0; dr.vx*=.9; }
      const dd = Math.hypot(dr.x-p.x, dr.y-p.y);
      if (dd < 40){ dr.x += (p.x-dr.x)*8*dt; dr.y += (p.y-dr.y)*8*dt; }
      if (dd < 12){
        if (this.inv.add(dr.key, dr.n)){
          dr.dead=true; this.updateHotbar();
          this.audio.play(SFX.coin);
        }
      }
    }
    this.drops = this.drops.filter(d=>!d.dead && d.t < 30);

    // flechas del jugador
    for (const pr of this.projectiles){
      pr.t += dt; pr.x += pr.vx*dt; pr.y += pr.vy*dt; pr.vy += 300*dt;
      if (this.world.solid(Math.floor(pr.x/TILE), Math.floor(pr.y/TILE))) pr.dead=true;
      for (const e of this.enemies){
        if (!e.dead && Math.hypot(e.x-pr.x, e.y-pr.y) < 14){ e.hurt(pr.dmg, 4, pr.x - Math.sign(pr.vx)*10, this); pr.dead=true; }
      }
    }
    this.projectiles = this.projectiles.filter(pr=>!pr.dead && pr.t<3);

    // proyectiles enemigos
    for (const sh of this.enemyShots){
      sh.t += dt; sh.x += sh.vx*dt; sh.y += sh.vy*dt; sh.vy += 240*dt;
      if (this.world.solid(Math.floor(sh.x/TILE), Math.floor(sh.y/TILE))) sh.dead=true;
      if (!p.dead && Math.abs(p.x-sh.x) < 8 && Math.abs(p.y-sh.y) < 12){
        p.damage(sh.dmg, this, sh.x, sh.y);
        sh.dead=true;
      }
    }
    this.enemyShots = this.enemyShots.filter(sh=>!sh.dead && sh.t<4);

    // enemigos / critters
    for (const e of this.enemies) if (!e.dead) e.update(dt, this.world, this);
    this.enemies = this.enemies.filter(e=>!e.dead);
    for (const c of this.critters) c.update(dt, this.world, this);
    this.critters = this.critters.filter(c=>!c.dead);

    this.particles.update(dt);
    this.floatTexts.update(dt);
    this.populateAround(p.x);

    // bioma actual (sigue al JUGADOR, no a la cámara: la narrativa es tuya) + transición
    const newBiome = this.world.biomeAt(Math.floor(p.x/TILE), Math.floor(p.y/TILE));
    if (newBiome !== this.biome){
      this.biome = newBiome;
      this.zoneName = BIOMES[newBiome].name;
      this.updateBiomeChip();
      this.saveGame(true); // guardar al cambiar de zona
    }

    // cámara
    const lookX = p.face * 26;
    const targX = p.x + lookX - this.renderer.w/2;
    const targY = p.y - this.renderer.h/2 - 20;
    this.cam.x += (targX - this.cam.x) * Math.min(1, 6*dt);
    this.cam.y += (targY - this.cam.y) * Math.min(1, 6*dt);
    this.cam.x = clamp(this.cam.x, 0, this.world.w*TILE - this.renderer.w);
    this.cam.y = clamp(this.cam.y, -60, this.world.h*TILE - this.renderer.h);

    this.updateStationNear();
    this.updateBars();

    // checkpoint por avance en superficie
    const ptx = Math.floor(p.x/TILE), pty = Math.floor(p.y/TILE);
    if (p.onGround && this.world.get(ptx, pty-1)===T.AIR && !this.world.isUnderground(ptx,pty)){
      if (Math.abs(p.x - this.world.checkpoint.x) > 480){
        this.world.checkpoint = { x:p.x, y:p.y - 8 };
        toast('⚑ Punto de control', 1400);
      }
    }

    // autosave cada 30 s
    this.autosaveT += dt;
    if (this.autosaveT > 30){ this.autosaveT = 0; this.saveGame(true); }

    // música por bioma (contrato biomas.js)
    const playerBiome = this.world.biomeAt(Math.floor(p.x/TILE), Math.floor(p.y/TILE));
    const musicBiome = BIOMES[playerBiome] || BIOMES.bosque;
    this.audio.music(dt, musicBiome);

    // clima del bioma (nieve, lluvia, hojas, arena, ceniza, pétalos...)
    this.renderer.updateWeather(dt, playerBiome);
    this.renderer._weatherBiome = playerBiome;
    this.draw();
  }

  draw(){
    const ctx = this.renderer.ctx, cam = this.cam;
    this.renderer.drawBackground(ctx, cam, this.biome);
    this.renderer.drawTiles(ctx, this.world, cam, this);
    // drops
    for (const dr of this.drops){
      const info = itemInfo(dr.key);
      const bob = Math.sin(this.time*4+dr.x)*2;
      ctx.font='13px serif'; ctx.textAlign='center';
      ctx.fillText(info?.icon||'?', dr.x-cam.x, dr.y-cam.y+bob);
    }
    // monedas
    for (const c of this.coinsList){
      ctx.fillStyle='#ffd76a'; ctx.strokeStyle='#a8720c'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(c.x-cam.x, c.y-cam.y, 4, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    }
    // flechas jugador
    for (const pr of this.projectiles){
      ctx.strokeStyle='#d8c8a0'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(pr.x-cam.x, pr.y-cam.y);
      ctx.lineTo(pr.x-cam.x - Math.sign(pr.vx)*8, pr.y-cam.y - pr.vy*0.02); ctx.stroke();
    }
    // piedras de bandido
    for (const sh of this.enemyShots){
      ctx.fillStyle='#9a8a78';
      ctx.beginPath(); ctx.arc(sh.x-cam.x, sh.y-cam.y, 3.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.arc(sh.x-cam.x+1, sh.y-cam.y+1, 1.5, 0, Math.PI*2); ctx.fill();
    }
    for (const c of this.critters) c.draw(ctx, cam);
    for (const e of this.enemies) e.draw(ctx, cam, this);
    this.player.draw(ctx, cam, this);
    this.particles.draw(ctx, cam);
    this.floatTexts.draw(ctx, cam);

    this.renderer.drawLighting(ctx, this.world, cam, this);
    this.renderer.drawPlayerGlow(ctx, cam, this.player, this.world, this.biome);
    this.renderer.drawWeather(ctx);
    this.renderer.drawVibrance(ctx);
    this.drawJoystick(ctx);
  }

  drawJoystick(ctx){
    const j = this.input.joy;
    const joy = $('joy-indicator'), knob = $('joy-knob');
    if (!joy || !knob) return;
    if (j.active){
      joy.style.display='block'; knob.style.display='block';
      joy.style.left = (j.baseX-46)+'px'; joy.style.top = (j.baseY-46)+'px';
      knob.style.left = (j.x-20)+'px'; knob.style.top = (j.y-20)+'px';
    } else { joy.style.display='none'; knob.style.display='none'; }
  }

  drawMenuBG(dt){
    const ctx = this.renderer.ctx;
    const g = ctx.createLinearGradient(0,0,0,this.renderer.h);
    g.addColorStop(0,'#2b2015'); g.addColorStop(1,'#120d09');
    ctx.fillStyle=g; ctx.fillRect(0,0,this.renderer.w,this.renderer.h);
    this.time += dt;
    ctx.fillStyle='rgba(232,178,58,.5)';
    for (let i=0;i<20;i++){
      const x = (Math.sin(i*3.1+this.time*.4)*.5+.5) * this.renderer.w;
      const y = (Math.sin(i*7.7+this.time*.6)*.5+.5) * this.renderer.h;
      const tw = (Math.sin(this.time*3+i)*.5+.5);
      ctx.globalAlpha = .2+tw*.5;
      ctx.beginPath(); ctx.arc(x, y, 1.5+tw, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha=1;
  }
}

// ---------- ARRANQUE ----------
const game = new Game();
window.__game = game;   // depuración
game.refreshContinueBtn();
$('menu').classList.add('on');

let last = performance.now();
function loop(now){
  const dt = Math.min((now - last)/1000, 0.05);
  last = now;
  game.update(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
