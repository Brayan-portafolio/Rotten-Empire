// ============================================================
// ROTTEN EMPIRE — Fase 4 · main.js
// Bucle principal, estado, HUD, paneles (mochila/crafteo/opciones/slots),
// stats de nivel, 12 biomas data-driven, spawn con pesos, clima,
// entryLines, audio por bioma, guardado multirranura y
// NARRATIVA: NPCs, diálogos, misiones, reputación, actos (F4)
// ============================================================
import { T, TILE_DEF, ITEMS, RECIPES, itemInfo, SFX, ENEMY_DEF, LOOT, RARITY_COLORS, BOSS_DEF } from './data.js';
import { BIOMES, BIOME_ORDER, pickWeighted } from './biomas.js';
import { CRITTERS } from './critters.js';
import { World, TILE } from './world.js';
import { Player, Enemy, Critter, NPC, Particles, FloatTexts, moveCollide, Pet } from './entities.js';
import { Boss } from './boss.js';
import { Inventory, Crafting, Save, AudioSys, Options, SAVE_VERSION, toast } from './systems.js';
import { DialogueSystem, QuestSystem, ReputationSystem, MemorySystem, StorySystem, checkCondition } from './rpg.js';
import { NPCS, DIALOGUES, QUESTS, MEMORIES, STORY, FACTIONS } from './historia.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { clamp, xpForLevel, fmt, fmtTime, statsForLevel, abilitiesForLevel, ABILITIES, canPlaceTile } from './utils.js';

// ---------- DOM ----------
const $ = id => document.getElementById(id);
const canvas = $('game');

// ---------- MÓVIL: UI táctil ----------
const touchHTML = `
  <div id="touch-ui">
    <div id="btn-jump" class="tbtn big"><svg viewBox="0 0 24 24"><path d="M12 4 L20 14 H15 V20 H9 V14 H4 Z" fill="#f0e4c8"/></svg></div>
    <div id="btn-attack" class="tbtn"><svg viewBox="0 0 24 24"><path d="M4 20 L14 10 M13 5 l6 6 -4 4 -6-6 z M16 16 l4 4" stroke="#f0e4c8" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-place" class="tbtn"><svg viewBox="0 0 24 24"><path d="M12 3 l7 4 v6 c0 4-3 7-7 8 c-4-1-7-4-7-8 V7 z" fill="none" stroke="#9fe89a" stroke-width="2" stroke-linejoin="round"/><path d="M12 8 v6 M9 11 h6" stroke="#9fe89a" stroke-width="2" stroke-linecap="round"/></svg></div>
    <div id="btn-dash" class="tbtn"><svg viewBox="0 0 24 24"><path d="M3 12 h8 M9 6 l6 6 -6 6 M14 6 l6 6 -6 6" stroke="#cfe8ff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <div id="btn-bag" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M6 8 h12 l-2 12 H8 z M9 8 V6 a3 3 0 0 1 6 0 v2" stroke="#f0e4c8" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-craft" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M14 4 l6 6 -4 4 -6-6 z M4 20 l6-6 M10 14 l4 4" stroke="#f0e4c8" stroke-width="2" fill="none" stroke-linecap="round"/></svg></div>
    <div id="btn-pet" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M12 21 C5 17 3 12 5.5 9 C8 6.5 11 8 12 10 C13 8 16 6.5 18.5 9 C21 12 19 17 12 21 Z" fill="#ff8aa0"/></svg></div>
    <div id="btn-journal" class="tbtn small"><svg viewBox="0 0 24 24"><path d="M6 3 h10 a2 2 0 0 1 2 2 v14 a2 2 0 0 1 -2 2 H6 a2 2 0 0 1 -2 -2 V5 a2 2 0 0 1 2 -2 z M8 7 h7 M8 11 h7 M8 15 h5" stroke="#f0e4c8" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></div>
    <!-- QOL: joystick fijo de 1 eje (izquierda/derecha) -->
    <div id="joy-base">
      <svg viewBox="0 0 104 104">
        <circle cx="52" cy="52" r="46" fill="rgba(20,15,8,.4)" stroke="rgba(150,120,60,.55)" stroke-width="2"/>
        <path d="M18 52 l10 -8 v16 z" fill="rgba(240,228,200,.55)"/>
        <path d="M86 52 l-10 -8 v16 z" fill="rgba(240,228,200,.55)"/>
      </svg>
      <div id="joy-knob"></div>
    </div>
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
    /* botones de acción (saltar/atacar/dash) en la esquina derecha, cómodos para el pulgar */
    #btn-jump{ right:calc(18px + env(safe-area-inset-right)); bottom:calc(16px + env(safe-area-inset-bottom)); width:76px; height:76px; }
    #btn-attack{ right:calc(104px + env(safe-area-inset-right)); bottom:calc(38px + env(safe-area-inset-bottom)); }
    #btn-place{ right:calc(176px + env(safe-area-inset-right)); bottom:calc(10px + env(safe-area-inset-bottom)); width:52px; height:52px; }
    #btn-place svg{ width:26px; height:26px; }
    #btn-dash{ right:calc(30px + env(safe-area-inset-right)); bottom:calc(104px + env(safe-area-inset-bottom)); width:52px; height:52px; }
    /* menús SEPARADOS de las acciones: mochila + diario en columna superior derecha,
       crafteo + acariciar separados abajo, con aire entre ellos (estilo Terraria) */
    #btn-bag{ right:calc(14px + env(safe-area-inset-right)); top:calc(78px + env(safe-area-inset-top)); }
    #btn-journal{ right:calc(64px + env(safe-area-inset-right)); top:calc(78px + env(safe-area-inset-top)); }
    #btn-craft{ right:calc(240px + env(safe-area-inset-right)); bottom:calc(24px + env(safe-area-inset-bottom)); }
    #btn-pet{ right:calc(240px + env(safe-area-inset-right)); bottom:calc(80px + env(safe-area-inset-bottom)); }
    /* joystick fijo de 1 eje */
    #joy-base{ position:fixed; width:104px; height:104px; pointer-events:none; z-index:34; display:none; }
    #joy-base svg{ width:104px; height:104px; }
    #joy-knob{ position:fixed; width:44px; height:44px; border-radius:50%; background:rgba(240,228,200,.85);
      border:2px solid rgba(120,90,40,.8); pointer-events:none; z-index:35; display:none;
      box-shadow:0 2px 6px rgba(0,0,0,.4); }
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
    this.buildMode = false;     // F6.2: modo construcción con zoom + cuadrícula
    this.buildZoom = 0;         // 0→1 animación de zoom
    this.buildDrag = null;      // celda bajo el dedo mientras arrastra
    this.pet = null;            // F6.2: el gato mascota (se une al nivel 5)
    this.petOwned = false;      // desbloqueado en el save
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
    this.dayTime = 0.12;            // F4.5: empieza poco después del amanecer
    this.boss = null;               // F5: jefe activo
    this.bossesDefeated = {};        // F5: jefes vencidos por id
    this.zoneName = BIOMES.reino_natal.name;
    this._seenBiomes = new Set();
    this.critterCollection = {}; // F3.4: pokédex de animalitos
    this._savedRep = null; this._savedAct = null; this._savedMemories = null; this._savedMilestones = null;
    this.initNarrative();        // F4: flags, quests, rep, actos
    this.playMemory('mem_inicio'); // prólogo
    this.renderer.initWeather();
    this.applyLevelStats();
    this.startPlay(true);
  }

  startPlay(fresh=false){
    this.state = 'play';
    this.audio.stopMenuMusic();   // F6.3: cortar cualquier música al entrar a jugar
    // F6.3: primer punto de control de la partida — destino fijo del portal
    // del gato (siempre te lleva al inicio, aunque pongas fogatas después)
    if (fresh || !this.firstCheckpoint){
      this.firstCheckpoint = { x: this.world.spawnX, y: this.world.spawnY };
    }
    this.portal = null;           // F6.3: portal del gato (se abre al tocarlo)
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
    // Migración de guardados antiguos (F2 400 tiles / F3.1 760 tiles → mundo 40.000):
    // los índices de edits ya no corresponden → se descartan, la posición del
    // jugador se recalcula sobre superficie segura y la partida (nivel/inventario) se conserva.
    const saveW = s.worldW || 400;
    const editsMap = new Map(Object.entries(s.edits || {}).map(([k,v])=>[+k, v]));
    let migrated = false;
    if (saveW !== this.world.w){
      migrated = true;
      if (editsMap.size) editsMap.clear();
      s.px = this.world.spawnX; s.py = this.world.spawnY;
      s.checkpoint = { x:this.world.spawnX, y:this.world.spawnY };
    } else if (editsMap.size){
      this.world.applyEdits(editsMap);
    }
    // regiones descubiertas (F3.3): región 0 siempre; el resto desde el save
    this.world.discovered = new Set([...(s.discovered||[]), 0]);
    this.player = new Player(s.px, s.py);
    // si el guardado trae una posición fuera del nuevo mundo, reubicar en superficie
    if (this.player.x < 0 || this.player.x > this.world.w*TILE){
      this.player.x = this.world.spawnX; this.player.y = this.world.spawnY;
      migrated = true;
    }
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
    this.critterCollection = s.critterCollection || {}; // F3.4
    this.chests = s.chests || {};                       // F6.3: cofres (por posición)
    // F6.2: el gato mascota — restaurarlo cerca del jugador
    this.petOwned = !!(s.petOwned);
    this._petName = s.petName || null;
    if (this.petOwned){
      this.pet = new Pet(this.player.x - 24, this.player.y);
      if (this._petName) this.pet.name = this._petName;
    } else if ((s.level||1) >= 5){
      // partida antigua que ya superó el nivel 5 → el gato se une igualmente
      this.unlockCat();
      if (this._petName && this.pet) this.pet.name = this._petName;
    }
    // F4: restaurar narrativa (guardado v4; v3 migra con narrativa vacía)
    this._savedRep = s.reputation || null;
    this._savedAct = s.currentAct || null;
    this._savedMemories = s.memoriesPlayed || null;
    this._savedMilestones = s.milestones || null;
    this.initNarrative();
    if (s.flags) Object.assign(this.flags, s.flags);
    if (s.questsActive) Object.assign(this.quests.active, s.questsActive);
    if (s.questsCompleted) Object.assign(this.quests.completed, s.questsCompleted);
    this.renderer.initWeather();
    this.applyLevelStats();
    this.world.checkpoint = s.checkpoint || { x:this.world.spawnX, y:this.world.spawnY };
    this.biome = this.world.biomeAt(Math.floor(s.px/TILE), Math.floor(s.py/TILE));
    this.zoneName = (BIOMES[this.biome]||BIOMES.bosque).name;
    this.dayTime = s.dayTime ?? 0.25;   // F4.5: hora del día guardada
    this.bossesDefeated = s.bossesDefeated || {};   // F5: jefes vencidos
    this.boss = null;
    this.startPlay();
    this.updateQuestHud();          // F4: HUD de misión activa al cargar
    this.updateStory();             // F4: acto e hitos al día
    toast('Partida cargada', 1600);
    if (migrated)
      setTimeout(()=> toast('⚠ Mundo ampliado a 100 zonas: tu partida se conservó, vuelve a empezar la exploración', 4200), 700);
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
      critterCollection: this.critterCollection || {},   // F3.4: colección
      petOwned: this.petOwned || false,                 // F6.2: gato mascota
      petName: this.pet ? this.pet.name : (this._petName || null),
      chests: this.chests || {},                        // F6.3: contenido de los cofres
      discovered: [...(this.world?.discovered||[0])],      // F3.3: regiones descubiertas
      // ---- F4: narrativa ----
      flags: this.flags || {},
      dayTime: this.dayTime ?? 0.25,   // F4.5: ciclo día/noche
      bossesDefeated: this.bossesDefeated || {},   // F5: jefes vencidos
      questsActive: this.quests ? {...this.quests.active} : {},
      questsCompleted: this.quests ? {...this.quests.completed} : {},
      reputation: this.rep ? {...this.rep.rep} : {},
      memoriesPlayed: [...(this.memorySys?.played||[])],
      milestones: [...(this.storySys?.milestones||[])],
      currentAct: this.currentAct || 'act1',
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
    const hadDash = !!p.power?.dash;
    p.power = {};
    for (const ab of abilitiesForLevel(this.level)) p.power[ab] = true;
    // QOL: el botón de Sprint móvil solo aparece al desbloquearlo (Nv 20)
    const dashBtn = $('btn-dash');
    if (dashBtn) dashBtn.style.display = p.power.dash ? 'flex' : 'none';
    if (p.power.dash && !hadDash && this.level > 1){
      toast('💨 ¡Sprint desbloqueado! (Nv 20)', 3000);
    }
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
        // F6: armas con durabilidad — barrita de filo bajo el icono
        let edgeEl = el.querySelector('.edge');
        if (info && info.dur && it.dur !== undefined){
          if (!edgeEl){
            edgeEl = document.createElement('i');
            edgeEl.className = 'edge';
            el.appendChild(edgeEl);
          }
          const r = it.dur / info.dur;
          edgeEl.style.width = `${Math.round(r*100)}%`;
          edgeEl.style.background = r > 0.6 ? '#8ad04a' : r > 0.3 ? '#e8b23a' : '#e05a3a';
        } else if (edgeEl) edgeEl.remove();
      } else { ic.textContent=''; qty.textContent=''; const e2=el.querySelector('.edge'); if (e2) e2.remove(); }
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
    const zone = (this.world.regionAt(Math.floor(this.player.x/TILE)) ?? 0) + 1;
    $('zone-chip').textContent = `${b.name} · Zona ${zone}/100`;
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
      // F6.2: ¡el gato de la portada se une a ti al nivel 5!
      if (this.level >= 5 && !this.petOwned){
        this.unlockCat();
      }
    }
    this.updateXpBar();
  }

  showLevelUp(){
    const ab = ABILITIES.find(a => a.lvl === this.level);
    $('lu-lvl').textContent = `¡Nivel ${this.level}!`;
    $('lu-abil').textContent = ab ? `${ab.icon} Desbloqueado: ${ab.name} — ${ab.desc}` : '';
    $('lu-skill').textContent = (this.level % 5 === 0)
      ? `+1 punto de habilidad (total: ${this.availSkillPts+1}) — gástalo en la mochila`
      : '';    $('levelup').classList.add('on');
    clearTimeout(this._luT);
    this._luT = setTimeout(()=> $('levelup').classList.remove('on'), ab ? 3200 : 1800);
  }

  // ---------- F6.2: EL GATO DE LA PORTADA (mascota) ----------
  // Primera mascota coleccionable: se une al llegar a nivel 5.
  // No combate, es invulnerable, dice "miau" y se puede acariciar y renombrar.
  unlockCat(){
    if (this.petOwned) return;
    this.petOwned = true;
    const p = this.player;
    this.pet = new Pet(p.x - 30, p.y);
    this.audio.play(SFX.capture);
    this.audio.play(SFX.meow);
    this.particles.burst(p.x-30, p.y-8, 18, '#ffd8a8', 80);
    this.floatTexts.add(p.x-30, p.y-26, '🐱', '#ffd8a8');
    toast('🐱 ¡El gato de la portada es tuyo! Primera mascota del reino', 3600);
    toast('Acarícialo con E · ponle nombre en el diario (J)', 3600);
    this.saveGame(true);
  }
  renamePet(){
    if (!this.pet) return;
    const name = prompt('¿Cómo se llama tu gato?', this.pet.name);
    if (name !== null && name.trim()){
      this.pet.name = name.trim().slice(0, 12);
      this._petName = this.pet.name;   // persistir aunque el gato se reposicione
      toast(`🐱 Ahora se llama ${this.pet.name}`, 1800);
      this.saveGame(true);
    }
  }
  petCat(){
    if (!this.pet) return false;
    const p = this.player;
    if (Math.hypot(this.pet.x-p.x, this.pet.y-p.y) > 40) return false;
    return this.pet.pet(this);
  }

  // F6.3: menú del gato — acariciar / portal / nombre
  showPetMenu(){
    if (!this.pet) return;
    this.sfx('ui');
    // panel flotante junto al gato (se cierra al tocar fuera o elegir)
    const existing = document.getElementById('pet-menu');
    if (existing){ existing.remove(); return; }
    const div = document.createElement('div');
    div.id = 'pet-menu';
    div.style.cssText = `position:absolute; left:50%; top:18%; transform:translateX(-50%);
      background:rgba(24,18,12,.94); border:2px solid #8a7a4a; border-radius:10px;
      padding:12px 14px; z-index:60; text-align:center; min-width:220px;
      box-shadow:0 4px 18px rgba(0,0,0,.6); font-family:inherit;`;
    div.innerHTML = `
      <div style="color:#e8b23a; font-weight:bold; letter-spacing:2px; margin-bottom:4px;">🐱 ${this.pet.name}</div>
      <div style="color:#a08c68; font-size:.72rem; margin-bottom:10px;">¿Qué quieres hacer?</div>
      <button id="petm-pet"    style="display:block; width:100%; margin:4px 0; padding:8px; background:#4a3a2a; color:#f0e4c8; border:1px solid #8a7a4a; border-radius:6px; cursor:pointer; font-size:.9rem;">🐾 Acariciar</button>
      <button id="petm-portal" style="display:block; width:100%; margin:4px 0; padding:8px; background:#3a2a5a; color:#d8c8ff; border:1px solid #7a5aa8; border-radius:6px; cursor:pointer; font-size:.9rem;">🌀 Portal al inicio</button>
      <button id="petm-name"   style="display:block; width:100%; margin:4px 0; padding:8px; background:#4a3a2a; color:#f0e4c8; border:1px solid #8a7a4a; border-radius:6px; cursor:pointer; font-size:.9rem;">✏️ Cambiar nombre</button>
      <button id="petm-close"  style="display:block; width:100%; margin:4px 0 4px; padding:6px; background:transparent; color:#a08c68; border:none; cursor:pointer; font-size:.8rem;">cerrar</button>`;
    document.body.appendChild(div);
    const close = ()=> div.remove();
    div.querySelector('#petm-pet').onclick = ()=>{ this.petCat(); close(); };
    div.querySelector('#petm-portal').onclick = ()=>{ this.openCatPortal(); close(); };
    div.querySelector('#petm-name').onclick = ()=>{ this.renamePet(); close(); };
    div.querySelector('#petm-close').onclick = close;
    // cerrar al tocar fuera o tras 6 s
    setTimeout(()=>{ if (document.body.contains(div)) close(); }, 6000);
  }

  // F6.3: portal del gato — SIEMPRE lleva al primer punto de control del juego
  openCatPortal(){
    if (!this.pet) return;
    const dst = this.firstCheckpoint || this.world.checkpoint;
    // el portal aparece junto al gato
    this.portal = {
      x: this.pet.x, y: this.pet.y - 10,
      tx: dst.x, ty: dst.y - 20,       // destino de teletransporte
      t: 0, life: 20,                   // dura 20 s
      used: false,
    };
    this.sfx('capture');
    this.particles.burst(this.pet.x, this.pet.y, 16, '#b08aff', 80);
    this.floatTexts.add(this.pet.x, this.pet.y-24, '🌀', '#c8a8ff');
    toast('🌀 ¡Portal abierto! Atraviésalo para volver al primer punto de control', 3000);
  }

  // F6.3: cofre — almacenamiento propio por posición. UI: depositar 1 del
  // item seleccionado / retirar con clic. 18 huecos por cofre.
  chestKey(tx,ty){ return tx + ',' + ty; }
  openChest(tx, ty){
    const key = this.chestKey(tx, ty);
    if (!this.chests) this.chests = {};
    if (!this.chests[key]){
      this.chests[key] = [];
      // F6.3: cofres de los REFUGIOS ABANDONADOS: la primera vez que se
      // abren traen el tesoro de quien murió ahí (monedas + botín por nivel)
      const isShelter = (this.world.shelters||[]).some(s => s.tx===tx && s.ty===ty);
      if (isShelter && !this._shelterLoot?.[key]){
        if (!this._shelterLoot) this._shelterLoot = {};
        this._shelterLoot[key] = true;
        const rng = Math.random;
        const lvl = this.level;
        this.chests[key].push({ key:'mat:coal', n: 2+Math.floor(rng()*4) });
        this.chests[key].push({ key:'food:bread', n: 1+Math.floor(rng()*2) });
        if (rng() < 0.6) this.chests[key].push({ key:'mat:rawIron', n: 1+Math.floor(rng()*3) });
        if (rng() < 0.35 && lvl >= 5) this.chests[key].push({ key:'mat:gem', n: 1 });
        if (rng() < 0.25) this.chests[key].push({ key:'tool:stone_sword', n: 1 });
        if (rng() < 0.15 && lvl >= 10) this.chests[key].push({ key:'power:heart_amulet', n: 1 });
        // y monedas sueltas encima
        this.spawnCoins(tx*TILE+8, ty*TILE-6, 8 + Math.floor(rng()*14));
        toast('📦 ¡El tesoro de los caídos! (las monedas cayeron al suelo)', 2400);
      }
    }
    this._openChest = { tx, ty, key };
    this.state = 'chest';
    this.sfx('ui');
    this.renderChestUI();
  }
  chestAdd(key, n){
    const ch = this.chests[this._openChest.key];
    if (!ch) return false;
    // apilar
    for (const s of ch){
      if (s && s.key === key){ s.n += n; return true; }
    }
    if (ch.length >= 18) return false;
    ch.push({ key, n });
    return true;
  }
  renderChestUI(){
    const div = document.getElementById('chest-ui');
    if (div) div.remove();
    const ch = this.chests[this._openChest.key];
    const d = document.createElement('div');
    d.id = 'chest-ui';
    d.style.cssText = `position:absolute; left:50%; top:50%; transform:translate(-50%,-50%);
      background:rgba(24,18,12,.96); border:2px solid #8a7a4a; border-radius:10px;
      padding:14px; z-index:70; min-width:280px; box-shadow:0 4px 22px rgba(0,0,0,.7); font-family:inherit;`;
    const sel = this.selectedItem();
    const selInfo = sel ? itemInfo(sel.key) : null;
    let slotsHtml = '';
    for (let i=0;i<18;i++){
      const s = ch[i];
      if (s){
        const info = itemInfo(s.key);
        slotsHtml += `<button data-ci="${i}" style="width:44px;height:44px;margin:2px;background:#3a2f22;border:1px solid #6a5a3a;border-radius:6px;color:#f0e4c8;font-size:1rem;cursor:pointer;position:relative;">${info?.icon||'?'}<span style="position:absolute;bottom:1px;right:3px;font-size:.62rem;">${s.n>1?s.n:''}</span></button>`;
      } else {
        slotsHtml += `<div style="width:44px;height:44px;margin:2px;background:rgba(255,255,255,.04);border:1px dashed #4a3f2a;border-radius:6px;"></div>`;
      }
    }
    d.innerHTML = `
      <div style="color:#e8b23a; font-weight:bold; letter-spacing:2px; margin-bottom:2px;">📦 Cofre</div>
      <div style="color:#a08c68; font-size:.72rem; margin-bottom:8px;">Toca un hueco para retirar · deposita con el botón</div>
      <div style="display:flex; flex-wrap:wrap; max-width:290px;">${slotsHtml}</div>
      <div style="margin-top:10px; display:flex; gap:8px; justify-content:center;">
        <button id="chest-dep" style="padding:8px 12px;background:${selInfo?'#4a3a2a':'#333'};color:${selInfo?'#f0e4c8':'#777'};border:1px solid #8a7a4a;border-radius:6px;cursor:${selInfo?'pointer':'not-allowed'};font-size:.85rem;">⬇ Depositar ${selInfo ? (selInfo.icon+' '+selInfo.name+' ×'+sel.n) : '(selecciona un objeto)'}</button>
        <button id="chest-close" style="padding:8px 12px;background:transparent;color:#a08c68;border:1px solid #6a5a3a;border-radius:6px;cursor:pointer;font-size:.85rem;">Cerrar</button>
      </div>`;
    document.body.appendChild(d);
    // retirar
    d.querySelectorAll('[data-ci]').forEach(b=>{
      b.onclick = ()=>{
        const i = parseInt(b.dataset.ci);
        const s = ch[i];
        if (!s) return;
        if (this.inv.add(s.key, s.n)){
          ch.splice(i,1);
          this.audio.play(SFX.coin);
          this.updateHotbar();
          this.renderChestUI();
        }
      };
    });
    // depositar todo el stack seleccionado
    const dep = d.querySelector('#chest-dep');
    if (dep && selInfo){
      dep.onclick = ()=>{
        const it = this.selectedItem();
        if (!it) return;
        if (this.chestAdd(it.key, it.n)){
          this.inv.take(it.key, it.n);
          this.audio.play(SFX.place);
          this.updateHotbar();
          this.renderChestUI();
        } else {
          this.toast('El cofre está lleno', 1400);
        }
      };
    }
    d.querySelector('#chest-close').onclick = ()=> this.closeChest();
  }
  closeChest(){
    const d = document.getElementById('chest-ui');
    if (d) d.remove();
    this._openChest = null;
    this.state = 'play';
    this.sfx('ui');
    this.saveGame(true);   // persistir el contenido del cofre
  }

  // el jugador cruza el portal → teletransporte al inicio
  updatePortal(dt){
    if (!this.portal) return;
    const po = this.portal;
    po.t += dt; po.life -= dt;
    if (po.life <= 0){ this.portal = null; return; }
    const p = this.player;
    if (!po.used && Math.hypot(p.x-po.x, p.y-po.y) < 26){
      po.used = true;
      // destello de ida
      this.particles.burst(p.x, p.y, 20, '#b08aff', 100);
      p.x = po.tx; p.y = po.ty;
      p.vx = 0; p.vy = 0;
      // recolocar cámara de golpe
      this.cam.x = clamp(p.x - this.renderer.w/2, 0, this.world.w*TILE - this.renderer.w);
      this.cam.y = clamp(p.y - this.renderer.h/2, -60, this.world.h*TILE - this.renderer.h);
      this.particles.burst(p.x, p.y, 24, '#b08aff', 100);
      this.sfx('capture');
      toast('🌀 ¡De vuelta al inicio!', 1800);
      this.portal = null;
    }
  }

  drawPortal(ctx){
    if (!this.portal) return;
    const po = this.portal, cam = this.cam;
    const x = po.x - cam.x, y = po.y - cam.y;
    const pul = 1 + Math.sin(po.t*5)*0.12;
    // óvalo del portal (violeta, girando)
    ctx.save();
    ctx.translate(x, y);
    for (let i=0;i<3;i++){
      ctx.strokeStyle = `rgba(${170+i*20},${120+i*20},255,${0.85-i*0.25})`;
      ctx.lineWidth = 3-i*0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13*pul*(1-i*0.14), 20*pul*(1-i*0.14), Math.sin(po.t*1.6+i)*0.22, 0, Math.PI*2);
      ctx.stroke();
    }
    // núcleo brillante
    ctx.fillStyle = 'rgba(140,80,255,.45)';
    ctx.beginPath(); ctx.ellipse(0, 0, 8*pul, 14*pul, 0, 0, Math.PI*2); ctx.fill();
    // partículas ascendentes
    for (let i=0;i<4;i++){
      const a = po.t*2 + i*Math.PI/2;
      ctx.fillStyle = 'rgba(200,168,255,.8)';
      ctx.beginPath();
      ctx.arc(Math.cos(a)*11, Math.sin(a)*17 - (po.t*14 % 30), 1.2, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    // etiqueta
    ctx.fillStyle = 'rgba(200,168,255,.9)';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌀 Portal', x, y - 30);
    ctx.textAlign = 'left';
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
    const night = this.isNight();   // F4.5: día/noche cambia la fauna hostil

    this.enemies = this.enemies.filter(e=>!e.dead && Math.abs(e.x-px)<range*1.8);
    const pUnderground = this.world.isUnderground(px/TILE, Math.floor(this.player.y/TILE));
    // QOL: en superficie SOLO hay enemigos de noche; de día el mundo es pacífico
    // (NPCs y animalitos). Las cuevas siguen teniendo fauna hostil siempre.
    let wantEnemies = pUnderground ? 5 : (night ? 9 : 0);
    // F4.5: al amanecer, los nocturnos en superficie arden (estilo Minecraft)
    if (!night && !pUnderground){
      for (const e of this.enemies){
        if (e.def.nightOnly && !e.dead){
          const surf = !this.world.isUnderground(Math.floor(e.x/TILE), Math.floor(e.y/TILE));
          if (surf){
            e.hp -= 14;   // se queman con la luz del sol
            e.hurtT = 0.15;
            if (Math.random()<.4) this.particles.burst(e.x, e.y, 3, '#ff9a3a', 60);
            if (e.hp <= 0) e.die(this);
          }
        }
      }
    }
    // QOL: de día, TODOS los enemigos de superficie se retiran (no solo nocturnos):
    // el mundo diurno queda para NPCs y animalitos
    if (!night){
      this.enemies = this.enemies.filter(e => {
        if (e.dead) return false;
        const surf = !this.world.isUnderground(Math.floor(e.x/TILE), Math.floor(e.y/TILE));
        return !(surf && Math.abs(e.x-px) > 220);   // los muy cercanos se desvanecen al alejarse
      });
    }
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
        //    F4.5: de noche en superficie se usa nightEnemies (no-muertos del bioma)
        const spawnBiome = this.world.biomeAt(sx2, sy2);
        const spawnUnder = this.world.isUnderground(sx2, sy2);
        const bSpawn = BIOMES[spawnBiome];
        const useNightPool = night && !spawnUnder && bSpawn?.nightEnemies;
        const poolHere = useNightPool ? bSpawn.nightEnemies
                        : (bSpawn?.enemies || BIOMES.bosque.enemies);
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
    // critters del bioma (pesos) — F4.5: solo de día en superficie; en cuevas siempre
    this.critters = this.critters.filter(c=>!c.dead && Math.abs(c.x-px)<range*1.8);
    // F4.5: de noche los animalitos se esconden (despawn suave lejos del jugador)
    if (night && !pUnderground) this.critters = this.critters.filter(c=>Math.abs(c.x-px)<260);
    const wantCritters = pUnderground ? 6 : (night ? 2 : 8) + Math.floor(Math.random()*4);
    if (this.critters.length < wantCritters && (pUnderground || !night) && Math.random()<.6){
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

  // F4.5: ¿es de noche? (dayTime 0.52-0.98; el sol cae a partir de 0.5)
  isNight(){ return this.dayTime >= 0.52 && this.dayTime < 0.98; }

  // ---------- F5: JEFES ----------
  trySummonBoss(altar){
    const def = BOSS_DEF[altar.boss];
    if (!def) return;
    if (this.bossesDefeated?.[altar.boss]){
      toast('✝ El guardián de este altar ya descansó. Su alma no volverá.', 2600);
      this.audio.play(SFX.error);
      return;
    }
    if (this.level < def.minLevel){
      toast(`⚔ Necesitas nivel ${def.minLevel} para despertar a ${def.name}. Vuelve más fuerte.`, 2800);
      this.audio.play(SFX.error);
      return;
    }
    if (this.boss){ toast('¡Ya hay un jefe despierto!', 1600); return; }
    // F6.3: horario de invocación estilo Terraria — el slime verde (primer
    // jefe) SOLO de día; todos los demás SOLO de noche (tensión nocturna)
    const isDaylight = !this.isNight();
    if (def.dayOnly && !isDaylight){
      toast('☀ El Limo Ancestral solo despierta con la luz del sol. Vuelve de día.', 2800);
      this.audio.play(SFX.error);
      return;
    }
    if (!def.dayOnly && isDaylight){
      toast(`🌙 ${def.name} solo despierta bajo la luna. Vuelve de noche.`, 2800);
      this.audio.play(SFX.error);
      return;
    }
    // invocación: humo + rugido + jefe cayendo del cielo
    this.boss = new Boss(altar.boss, altar.x, altar.y - 120);
    this.boss.altarX = altar.x;
    this.particles.burst(altar.x, altar.y, 30, '#c8a0ff', 160);
    this.particles.burst(altar.x, altar.y-40, 20, def.color, 120);
    this.audio.play(SFX.kill);
    toast('⚔ ' + def.intro, 4200);
    this.showBossBar(true);
    // F6.3: la música épica suena durante la batalla del jefe
    this.audio.startMenuMusic();
  }

  onBossDefeated(boss){
    this.bossesDefeated[boss.id] = true;
    this.flags[boss.def.flag] = true;
    this.showBossBar(false);
    this.audio.stopMenuMusic();   // F6.3: victoria → la música de batalla se corta
    toast(`🏆 ¡${boss.def.name} derrotado!`, 3200);
    this.audio.play(SFX.kill);
    // FINAL DEL JUEGO: el Monstruo Legendario abre el final cinematográfico
    if (boss.def.final){
      this.flags.juego_completado = true;
      // dar margen para recoger el loot antes del final
      setTimeout(()=> this.showEnding(boss.def.ending), 2600);
    }
  }

  // barra de jefe (HUD superior) — visible/oculta + progreso
  showBossBar(on){ const el = $('boss-bar'); if (el) el.style.display = on ? 'block' : 'none'; }
  updateBossBar(){
    const el = $('boss-bar');
    if (!el || !this.boss || this.boss.dead) return;
    const fill = $('boss-hp-fill'), name = $('boss-name');
    if (name) name.textContent = this.boss.def.name + '  ·  Fase ' + (this.boss.phase+1);
    if (fill) fill.style.width = Math.max(0, (this.boss.hp/this.boss.maxhp)*100) + '%';
  }

  // F5: final cinematográfico + créditos
  showEnding(ending){
    const ov = $('ending-overlay');
    if (!ov) return;
    $('ending-title').textContent = ending.title;
    $('ending-text').textContent = ending.text;
    ov.style.display = 'flex';
    this.state = 'ending';   // pausa el juego
    this.audio.play(SFX.levelup);
    this.saveGame(true);
  }

  // F4.5: reloj HUD (dayTime 0-1 → 24h empezando 06:00)
  updateClock(){
    const el = $('clock-chip');
    if (!el) return;
    const t = this.dayTime ?? 0.25;
    // 0 = 06:00 amanecer · 0.25 = 12:00 · 0.5 = 18:00 atardecer · 0.75 = 00:00
    let mins = Math.floor(((t + 0.25) % 1) * 24 * 60);
    const hh = String(Math.floor(mins/60)).padStart(2,'0');
    const mm = String(mins%60).padStart(2,'0');
    const night = this.isNight();
    // icono: amanecer ☀ · noche 🌙 · transiciones 🌅
    const icon = (t > 0.44 && t < 0.56) ? '🌇' : (t > 0.96 || t < 0.04) ? '🌅' : night ? '🌙' : '☀';
    el.textContent = `${icon} ${hh}:${mm}`;
    el.style.color = night ? '#a8c0e8' : '#ffd76a';
  }

  // ---------- APUNTADO ----------
  targetTile(forMine=false){
    const p = this.player;
    let wx, wy;
    if (this.input.isMobile || !this.input.mouseActive){
      // F6: apuntado Terraria-móvil — si delante no hay nada que picar,
      // el objetivo baja al bloque bajo los pies (picar hacia abajo)
      const front = { wx: p.x + p.face*22, wy: p.y + 4 };
      const ftx = Math.floor(front.wx/TILE), fty = Math.floor(front.wy/TILE);
      const frontTile = this.world.inBounds(ftx,fty) ? this.world.get(ftx,fty) : T.AIR;
      const frontMinable = frontTile!==T.AIR && TILE_DEF[frontTile]?.hard !== Infinity;
      if (frontMinable || !forMine){
        wx = front.wx; wy = front.wy;
      } else {
        // bloque directamente bajo los pies (donde apoyo)
        wx = p.x; wy = p.y + p.h/2 + 6;
      }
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
    const {tx,ty} = this.targetTile(true);   // F6: permite picar bajo los pies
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
    if (t===T.AIR || t===T.WATER) return;   // F6.2: el agua no se pica (Terraria)
    // Talado estilo Terraria: romper un tronco tumba el árbol entero
    if ([T.WOOD, T.PINE, T.JUNGLE_TREE, T.SWAMP_TREE].includes(t)){
      this.fellTree(tx,ty);
      return;
    }
    this._harvestTile(tx,ty,t,d);
    // F6.2: agua Terraria — al romper un bloque, si al otro lado hay agua
    // (charca/cascada/agua viva), se activa, se desborda y chorrea hacia aquí
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=tx+dx, ny=ty+dy;
      const nt = this.world.get(nx,ny);
      if (nt===T.WATER) this.world.wake(nx,ny);
      else if (nt===T.PUDDLE || nt===T.WATERFALL) this.world.activateWater(nx,ny);
    }
    this.world.wake(tx, ty);   // el hueco puede recibir agua del paso siguiente
    this.updateStationNear();
  }

  // Recolección de un bloque individual (sin recursión de árbol)
  _harvestTile(tx,ty,t,d){
    this.world.set(tx,ty,T.AIR);
    this.world.recordEdit(tx,ty,T.AIR);
    this.audio.play(SFX.break);
    this.particles.burst(tx*TILE+8, ty*TILE+8, 10, d.spark || d.col, 90);
    if (d.drop && (d.chance===undefined || Math.random() < d.chance)){
      let n = 1;
      if (d.n) n = d.n[0] + Math.floor(Math.random()*(d.n[1]-d.n[0]+1));
      this.spawnDrop(tx*TILE+8, ty*TILE+8, d.drop, n);
    }
    // F4 narrativa: la carta del Rey está escondida en las ruinas del reino natal
    if (t===T.RUIN_BRICK && this.quests?.active?.q_main_02_carta
        && this.world.regionAt(tx)===0 && Math.random() < 0.35){
      this.spawnDrop(tx*TILE+8, ty*TILE+8, 'mat:carta_real', 1);
      toast('📜 ¡Algo viejo cae de entre los ladrillos!', 2400);
    }
    // F4: la flor de los dioses verdes brota de la superficie de la jungla
    if (t===T.JUNGLE_TREE && this.quests?.active?.q_side_04_ciudad_rica && Math.random() < 0.10){
      this.spawnDrop(tx*TILE+8, ty*TILE+8, 'mat:flor_jungla', 1);
      toast('🌺 Una flor extraña cae del árbol', 2400);
    }
  }

  // Tala el árbol completo conectado al tronco (tx,ty):
  // BFS sobre troncos 4-conectados (hacia arriba) y luego hojas/lianas de la copa.
  fellTree(tx,ty){
    const TRUNKS = [T.WOOD, T.PINE, T.JUNGLE_TREE, T.SWAMP_TREE];
    const CANOPY = [T.LEAF, T.VINE];
    const isTrunk = (x,y)=> TRUNKS.includes(this.world.get(x,y));
    const isCanopy = (x,y)=> CANOPY.includes(this.world.get(x,y));
    const seen = new Set();
    const trunks = [];
    const canopy = [];
    // 1) troncos conectados (suben desde el bloque roto y abrazan ramas bajas)
    const q = [[tx,ty]];
    seen.add(this.world.idx(tx,ty));
    let guard = 0;
    while (q.length && guard++ < 300){
      const [x,y] = q.shift();
      trunks.push([x,y]);
      for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){ // arriba primero
        const nx=x+dx, ny=y+dy, k=this.world.idx(nx,ny);
        if (!seen.has(k) && this.world.inBounds(nx,ny) && isTrunk(nx,ny)){
          seen.add(k); q.push([nx,ny]);
        }
      }
    }
    // 2) copa: hojas/lianas 4-conectadas a los troncos (y entre sí)
    const q2 = trunks.slice();
    guard = 0;
    while (q2.length && guard++ < 400){
      const [x,y] = q2.shift();
      for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
        const nx=x+dx, ny=y+dy, k=this.world.idx(nx,ny);
        if (!seen.has(k) && this.world.inBounds(nx,ny) && isCanopy(nx,ny)){
          seen.add(k); canopy.push([nx,ny]); q2.push([nx,ny]);
        }
      }
    }
    // 3) cosechar todo: drops de cada bloque + XP
    let blocks = 0;
    for (const [x,y] of trunks){
      const t = this.world.get(x,y);
      if (t===T.AIR) continue;
      this._harvestTile(x,y,t,TILE_DEF[t]);
      this.gainXP(1);
      blocks++;
    }
    for (const [x,y] of canopy){
      const t = this.world.get(x,y);
      if (t===T.AIR) continue;
      this._harvestTile(x,y,t,TILE_DEF[t]);
      blocks++;
    }
    if (blocks > 0) toast(`🪓 Árbol talado (+${blocks} bloques)`, 1400);
    this.mineTile = null;
    this.updateStationNear();
  }

  // F6.2: modo construcción estilo Terraria — zoom + cuadrícula de colocación.
  // Se activa manteniendo pulsado COLOCAR con un material de construcción
  // seleccionado (troncos, tablas, tierra…). Tocar una casilla del grid
  // coloca el bloque ahí; arrastrar coloca en serie.
  toggleBuildMode(force){
    const want = force ?? !this.buildMode;
    if (want){
      const it = this.selectedItem();
      const info = it ? itemInfo(it.key) : null;
      if (!info || info.cat!=='tile' || !it.n){
        this.toast('Selecciona un material de construcción 🧱', 1600);
        this.sfx('error');
        return;
      }
      this.buildMode = true;
      this.sfx('ui');
      this.toast('🧱 Modo construir: toca las casillas · B para salir', 2200);
    } else {
      this.buildMode = false;
      this.buildDrag = null;
      this.sfx('ui');
    }
  }

  // ¿es válido colocar el tile seleccionado en (tx,ty)? (reutiliza las reglas de place)
  _canPlaceAt(tx,ty,tileId,tileDefHere){
    // F6.2: reglas compartidas con los tests (utils.canPlaceTile)
    return canPlaceTile(this.world, this.player, TILE_DEF, T, tx, ty, tileId);
  }

  // colocar en la casilla del grid que se ha tocado
  placeAt(tx,ty){
    const it = this.selectedItem();
    // F6.3: MODO BORRAR — con la mano vacía (o sin material), tocar una
    // casilla del grid QUITA el bloque de ahí (recuperas el drop).
    // Colocar y quitar, independientes del pico (estilo Terraria móvil).
    if (!it || it.n <= 0 || itemInfo(it.key)?.cat !== 'tile'){
      const t = this.world.get(tx,ty);
      const d = TILE_DEF[t];
      if (t!==T.AIR && t!==T.WATER && d && d.hard !== Infinity && d.hard <= 200){
        this.breakTile(tx,ty);   // quita el bloque (y suelta el drop)
      }
      return;
    }
    const info = itemInfo(it.key);
    if (!info || info.cat!=='tile') return;
    const tileId = parseInt(info.id);
    const tileDefHere = TILE_DEF[tileId];
    if (!this._canPlaceAt(tx,ty,tileId,tileDefHere)) return;
    this.world.set(tx,ty,tileId);
    this.world.recordEdit(tx,ty,tileId);
    this.inv.take(it.key, 1);
    this.audio.play(SFX.place);
    this.particles.burst(tx*TILE+8, ty*TILE+8, 3, '#fff', 30);
    this.updateHotbar();
    if (tileDefHere && tileDefHere.checkpoint){
      this.world.checkpoint = { x: tx*TILE+8, y: ty*TILE-14 };
      toast('🏕️ Punto de control establecido', 1800);
    }
    this.updateStationNear();
    if (it.n <= 0) this.toggleBuildMode(false);   // se acabó el material → salir
  }

  // celda del grid de construcción bajo un punto de pantalla
  buildCellAt(clientX, clientY){
    const r = canvas.getBoundingClientRect();
    const zs = this.renderer.scale ?? 1;
    const p = this.player;
    // pantalla → mundo con el MISMO zoom que el render (centrado en el jugador):
    // render: ctx.translate(ox,oy); ctx.scale(zs) sobre coords cam-relativas,
    // así que world = cam + (pantalla - ox)/zs
    const cx = p.x - this.cam.x, cy = p.y - this.cam.y;
    const ox = cx - cx*zs, oy = cy - cy*zs;
    const wx = ((clientX - r.left) * (this.renderer.w / r.width) - ox) / zs + this.cam.x;
    const wy = ((clientY - r.top) * (this.renderer.h / r.height) - oy) / zs + this.cam.y;
    return { tx: Math.floor(wx/TILE), ty: Math.floor(wy/TILE), wx, wy };
  }

  place(){
    const it = this.selectedItem();
    if (!it) return;
    const info = itemInfo(it.key);
    if (!info || info.cat!=='tile') return;
    const p = this.player;
    const tileId = parseInt(info.id);
    const tileDefHere = TILE_DEF[tileId];
    // F6: objetivo — el de enfrente; si no es colocable ahí, columna bajo los pies
    // (así se hacen torres estilo Terraria: saltar + colocar debajo)
    let {tx,ty} = this.targetTile();
    const colocableEn = (x,y)=>{
      if (!this.world.inBounds(x,y)) return false;
      const t0 = this.world.get(x,y);
      return t0===T.AIR || TILE_DEF[t0]?.replaceable;
    };
    if (!colocableEn(tx,ty)){
      const ptx = Math.floor(p.x/TILE);
      // primer hueco bajo los pies dentro de la propia columna del jugador
      const feetY = Math.floor((p.y + p.h/2 + 2)/TILE);
      for (let yy = feetY; yy < feetY + 4; yy++){
        if (colocableEn(ptx, yy)){ tx = ptx; ty = yy; break; }
      }
    }
    if (!this.world.inBounds(tx,ty)) return;
    // F6: colocación inteligente — si el objetivo flota sobre aire, el objeto
    // "cae" hasta el suelo (mesa, yunque, fogata… siempre apoyan en el suelo)
    if (tileDefHere && !tileDefHere.solid){
      let yy = ty;
      let guard = 0;
      while (guard++ < 6 && this.world.inBounds(tx, yy+1) &&
             this.world.get(tx,yy+1)===T.AIR) yy++;
      ty = yy;
    }
    if (!this.world.inBounds(tx,ty)) return;
    // se puede colocar sobre aire o sobre agua decorativa (charca/cascada, F4.5)
    const tileHere = this.world.get(tx,ty);
    if (tileHere!==T.AIR && !TILE_DEF[tileHere]?.replaceable) return;
    const px0=p.x-p.w/2, px1=p.x+p.w/2, py0=p.y-p.h/2, py1=p.y+p.h/2;
    // F6: colocar bajo los pies SÍ se permite (torre); solo se bloquea si el
    // bloque sólido pisaría el cuerpo lateralmente
    const tileBottom = ty*TILE, tileTop = (ty+1)*TILE;
    if (tileDefHere && tileDefHere.solid &&
        tx*TILE < px1 && (tx+1)*TILE > px0 &&
        tileTop > py0 && tileBottom < py1 &&
        tx !== Math.floor(p.x/TILE)) return;   // columna propia = torre, permitido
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
    // F6: el filo modula el daño — Afilada 100% · Desgastada 80% · Embotada 60%
    let edgeMul = 1;
    if (isWeapon && info.dur && this.inv.items[this.selSlot]?.dur !== undefined){
      edgeMul = this.inv._edgeState(this.inv.items[this.selSlot], info)==='sharp' ? 1
              : this.inv._edgeState(this.inv.items[this.selSlot], info)==='worn' ? 0.8 : 0.6;
    }
    const dmg = Math.round((baseDmg + p.dmgBonus) * wrathMul * edgeMul);
    const kb = isWeapon ? info.kb : 3;
    const hx = p.x + p.face*14, hy = p.y;
    let hitAny = false;
    // F5: hitbox del golpe también contra el jefe (patrón onPlayerAttack)
    if (this.boss && !this.boss.dead
        && Math.abs(this.boss.x-hx) < 26 + this.boss.w/2
        && Math.abs(this.boss.y-hy) < 24 + this.boss.h/2){
      this.boss.takeDamage(dmg, p.x, this);
      hitAny = true;
    }
    for (const e of this.enemies){
      if (e.dead) continue;
      if (Math.hypot(e.x-hx, e.y-hy) < 26){
        e.hurt(dmg, kb, p.x, this);
        hitAny = true;
      }
    }
    // F6: desgaste del arma — cada golpe que acierta resta 1 de durabilidad;
    // al llegar a 0 el arma se rompe (aviso + partículas)
    if (isWeapon && hitAny){
      const res = this.inv.wearWeapon(this.selSlot);
      if (res==='broken'){
        toast(`💔 ¡Tu ${info.name} se rompió!`, 2500);
        this.audio.play(SFX.break);
        this.particles.burst(p.x + p.face*10, p.y-4, 8, '#c8c8d0', 80);
        this.updateHotbar();
      } else if (res==='dull'){
        const st = this.inv._edgeState(this.inv.items[this.selSlot], info);
        toast(`${this.inv.edgeName(st)} — el daño baja`, 1800);
      }
    }
    if (hitAny) this.audio.play(SFX.hit);
    this.swingT = 0.18;
  }

  mobileAttack(){
    const p = this.player;
    // F6: igual que el botón de escritorio — con espada golpea SIEMPRE
    // (antes solo atacaba si había un enemigo común a <42px: los jefes
    // quedaban fuera y la espada "solo servía para cortar madera")
    const sel = this.selectedItem();
    const selInfo = sel ? itemInfo(sel.key) : null;
    const isSword = selInfo && selInfo.cat==='tool' && selInfo.kb && !selInfo.ranged && !selInfo.speed;
    if (isSword){ this.attack(); return; }
    const near = this.enemies.some(e=>!e.dead && Math.hypot(e.x-p.x,e.y-p.y) < 42);
    if (near) this.attack();
  }

  spawnEnemyShot(x, y, vx, vy, dmg, fromType){
    this.enemyShots.push({ x, y, vx, vy, t:0, dmg, from:fromType });
  }

  // ---------- INTERACCIÓN (acariciar / recoger) ----------
  // ============================================================
  // FASE 4 — NARRATIVA Y RPG
  // ============================================================
  // Estado canónico para condiciones de diálogo/misión/acto
  rpgState(){
    return {
      level: this.level,
      regionIndex: this.world ? this.world.regionAt(Math.floor(this.player.x/TILE)) : 0,
      flags: this.flags,
      inventory: this.inv ? { ...this.inv.countMap?.() } : {},
      quests: { active: this.quests?.active || {}, completed: this.quests?.completed || {} },
      reputation: this.rep?.rep || {},
      memoriesPlayed: this.memoriesPlayed,
      milestones: this.milestones,
      currentAct: this.currentAct,
      showMemory: m => this.showNextMemoryFromQuest(m),
      giveXp: n => this.gainXP(n),
      giveCoins: n => { this.player.coins += n; this.updateBars(); },
      giveItem: (key, qty) => { this.inv.add(key, qty); this.updateHotbar(); },
      takeItem: (key, qty) => { this.inv.take(key, qty); this.updateHotbar(); },
      addRep: (f, v) => { this.rep.add(f, v); this.toastRep(f, v); },
      playMemory: id => this.playMemory(id),
    };
  }

  initNarrative(){
    this.flags = {};                 // banderas narrativas
    this.npcs = [];                   // NPCs vivos en el mundo
    this.shopOpenNpc = null;         // tienda abierta
    this.memQueue = [];              // memorias en cola (se muestran de 1 en 1)
    this.rep = new ReputationSystem(this._savedRep);
    this.quests = new QuestSystem();
    this.dialogue = new DialogueSystem((effects, state)=> this.applyEffects(effects, state));
    this.memorySys = new MemorySystem(this.rpgState());
    this.storySys = new StorySystem(this.rpgState());
    this.currentAct = this._savedAct || 'act1';
    this.memoriesPlayed = this._savedMemories || [];
    this.milestones = this._savedMilestones || [];
  }

  // Handler de effects de diálogo/misión
  applyEffects(effects, state){
    if (effects.setFlags)  Object.assign(this.flags, effects.setFlags);
    if (effects.giveQuest) this.giveQuest(effects.giveQuest);
    if (effects.giveItem)  { this.inv.add(effects.giveItem.key, effects.giveItem.qty); this.updateHotbar(); }
    if (effects.giveXp)    this.gainXP(effects.giveXp);
    if (effects.takeItem)  { this.inv.take(effects.takeItem.key, effects.takeItem.qty); this.updateHotbar(); }
    if (effects.addRep)    for (const [f,v] of Object.entries(effects.addRep)){ this.rep.add(f, v); this.toastRep(f, v); }
    if (effects.playMemory) this.playMemory(effects.playMemory);
    if (effects.openShop)  this.openShop(effects.openShop);
  }

  giveQuest(qid){
    if (!this.quests) return;
    const def = QUESTS[qid];
    if (!def) return;
    if (this.quests.give(qid, this.rpgState())){
      toast(`📜 Nueva misión: ${def.title}`, 2800);
      this.audio.play(SFX.level);
      this.updateQuestHud();
      this.saveGame(true);
    }
  }

  // Evento del juego → misiones (collect/craft/talk/visit/kill/pet)
  questEvent(type, payload){
    if (!this.quests) return;
    const changes = this.quests.onEvent(type, payload, this.rpgState());
    for (const ch of changes){
      if (ch.completed){
        const def = QUESTS[ch.qid];
        toast(`✔ ¡${ch.title} completada! (+${def.rewards?.xp||0} XP)`, 3200);
        this.audio.play(SFX.level);
        this.floatTexts.add(this.player.x, this.player.y-30, '📜 ✔', '#ffd700');
        if (def.rewards?.coins) this.spawnCoins(this.player.x, this.player.y-10, def.rewards.coins);
        // las misiones de entrega consumen sus objetos
        if (ch.qid === 'q_side_02_minero') this.inv.take('mat:rawIron', 10), this.updateHotbar();
        if (ch.qid === 'q_side_04_ciudad_rica') this.inv.take('mat:flor_jungla', 1), this.updateHotbar();
      } else {
        toast(`○ ${ch.text} (${ch.now}/${ch.target})`, 1500);
      }
    }
    if (changes.length) this.updateQuestHud();
  }

  toastRep(faction, delta){
    if (!delta) return;
    const f = FACTIONS[faction];
    if (f) toast(`${delta>0?'+':''}${delta} reputación con ${f.name}`, 1600);
  }

  // ---------- NPCs ----------
  // Spawn por bioma: 1 instancia por NPC cuyo hábitat coincida,
  // posicionada en superficie cerca del jugador (no en cuevas)
  spawnNpcsAround(){
    if (!this.npcs) return;
    const p = this.player;
    // limpiar lejanos
    this.npcs = this.npcs.filter(n => Math.abs(n.x - p.x) < 2200 || n.def.essential);
    const present = new Set(this.npcs.map(n=>n.id));
    const region = this.world.regionAt(Math.floor(p.x/TILE));
    const biomeId = this.world.regions[region].biomeId;
    for (const [id, def] of Object.entries(NPCS)){
      if (def.onlyInMemory || present.has(id)) continue;
      const inBiome = def.regions.includes('*') || def.regions.includes(biomeId);
      if (!inBiome) continue;
      // '* ' (mercader viajero): solo con suerte y lejos de otros
      const rare = def.regions.includes('*');
      if (rare && Math.random() > 0.35) continue;
      // posición: superficie a 300-900px del jugador
      const side = Math.random()<.5 ? -1 : 1;
      const tx = clamp(Math.floor(p.x/TILE) + side*(20 + Math.floor(Math.random()*40)), 3, this.world.w-4);
      const sy = this.world.surfaceY(tx);
      if (this.world.get(tx, sy-1) !== T.AIR) continue;   // sin hueco (árbol/casa)
      this.npcs.push(new NPC(id, tx*TILE+8, (sy)*TILE - def.size[1]/2 - 2));
    }
  }

  talkToNpc(npc){
    if (this.state !== 'play') return;
    npc.talked = true;
    npc.facing = Math.sign(this.player.x - npc.x) || 1;
    this.audio.play(SFX.ui);
    const st = this.rpgState();
    if (!this.dialogue.start(npc.id, st)){
      // sin nodo disponible: réplica corta genérica
      toast(`${npc.def.name}: "…"`, 1400);
      return;
    }
    this.state = 'dialogue';
    this.questEvent('npc_talked', { id: npc.id });
    this.renderDialogue();
  }

  renderDialogue(){
    const node = this.dialogue.current;
    const npc = this.dialogue.currentNpc;  // def de NPCS (no instancia)
    if (!node){ this.closeDialogue(); return; }
    $('dlg').classList.add('on');
    $('dlg-portrait').textContent = npc ? npc.icon : (node.speaker==='narrador' ? '📖' : '🧒');
    $('dlg-speaker').textContent = npc ? npc.name
      : (node.speaker==='narrador' ? 'Narrador' : 'El Príncipe');
    $('dlg-text').textContent = node.text;
    const optsEl = $('dlg-options');
    optsEl.innerHTML = '';
    const st = this.rpgState();
    const options = this.dialogue.availableOptions(st);
    if (options.length){
      for (const opt of options){
        const b = document.createElement('button');
        b.className = 'dlg-option';
        b.textContent = opt.text;
        b.onclick = ()=>{ this.chooseDialogueOption(opt.i); };
        optsEl.appendChild(b);
      }
    } else {
      const b = document.createElement('button');
      b.className = 'dlg-option dlg-continue';
      b.textContent = node.end ? 'Cerrar ✕' : 'Continuar ▸';
      b.onclick = ()=>{
        if (node.end || !node.next){ this.closeDialogue(); }
        else { this.dialogue._enter(DIALOGUES[node.next], st); this.renderDialogue(); }
      };
      optsEl.appendChild(b);
    }
  }

  chooseDialogueOption(i){
    const st = this.rpgState();
    const res = this.dialogue.choose(i, st);
    if (res === 'shop'){ this.closeDialogue(false); this.updateQuestHud(); return; }
    if (!this.dialogue.isOpen || this.dialogue.current?.end && !this.dialogue.current?.options?.length){
      // el nodo termina
      if (this.dialogue.current?.end){ this.closeDialogue(); return; }
    }
    if (!this.dialogue.isOpen){ this.closeDialogue(); return; }
    this.renderDialogue();
    this.updateQuestHud();
  }

  closeDialogue(save=true){
    this.dialogue.close();
    $('dlg').classList.remove('on');
    if (this.state === 'dialogue') this.state = 'play';
    if (save) this.saveGame(true);
  }

  // ---------- TIENDA ----------
  openShop(npcId){
    const def = NPCS[npcId];
    if (!def?.shop) return;
    this.shopOpenNpc = npcId;
    this.state = 'shop';
    $('shop-title').textContent = `🛒 ${def.name}`;
    const tier = this.rep.tier('mercaderes');
    const mult = this.rep.priceMultiplier('mercaderes');
    $('shop-rep').textContent =
      `Gremio de Mercaderes te ve como ${tier.name} — precios ×${mult.toFixed(2)}`;
    const list = $('shop-list');
    list.innerHTML = '';
    for (const key of def.shop.items){
      const info = itemInfo(key);
      if (!info) continue;
      const base = def.shop.prices?.[key] ?? 10;
      const price = Math.max(1, Math.round(base * mult));
      const row = document.createElement('div');
      row.className = 'shop-row';
      row.innerHTML = `<div class="ic">${info.icon}</div>
        <div class="info"><b>${info.name}</b><small>${info.desc||''}</small></div>
        <span class="coins-price">🪙 ${price}</span>`;
      const btn = document.createElement('button');
      btn.textContent = 'Comprar';
      btn.disabled = this.player.coins < price;
      btn.onclick = ()=>{
        if (this.player.coins < price) return;
        this.player.coins -= price;
        if (this.inv.add(key, 1)){
          this.audio.play(SFX.coin);
          this.questEvent('item_collected', { id: key, amount: 1 });
          toast(`Comprado: ${info.name}`, 1200);
          this.updateHotbar(); this.updateBars();
          this.openShop(npcId); // refrescar precios/disabled
        } else {
          this.player.coins += price;
          toast('Inventario lleno', 1400);
        }
      };
      row.appendChild(btn);
      list.appendChild(row);
    }
    // sección de venta: vender materiales y tiles con valor
    const sellable = this.inv.items.filter(s => s && s.n > 0 &&
      (s.key.startsWith('mat:') || s.key.startsWith('tile:')) && s.key !== 'mat:pase_mercado' && s.key !== 'mat:carta_real');
    if (sellable.length){
      const h = document.createElement('div');
      h.innerHTML = '<div style="color:#a08c68; font-size:.72rem; letter-spacing:2px; margin:10px 0 4px;">VENDER</div>';
      list.appendChild(h);
      for (const s of sellable.slice(0, 8)){
        const info = itemInfo(s.key);
        const value = Math.max(1, Math.round((info?.rarity==='epic'?6 : info?.rarity==='rare'?4 : 1)));
        const row = document.createElement('div');
        row.className = 'shop-row';
        row.innerHTML = `<div class="ic">${info?.icon||'📦'}</div>
          <div class="info"><b>${info?.name||s.key}</b><small>tienes ${s.n}</small></div>
          <span class="coins-price">🪙 ${value}</span>`;
        const btn = document.createElement('button');
        btn.textContent = 'Vender';
        btn.onclick = ()=>{
          this.inv.take(s.key, 1);
          this.player.coins += value;
          this.audio.play(SFX.coin);
          this.score += 2;
          this.updateHotbar(); this.updateBars();
          this.openShop(npcId);
        };
        row.appendChild(btn);
        list.appendChild(row);
      }
    }
    $('shop').classList.add('on');
  }
  closeShop(){
    this.shopOpenNpc = null;
    $('shop').classList.remove('on');
    if (this.state === 'shop') this.state = 'play';
    this.saveGame(true);
  }

  // ---------- DIARIO ----------
  toggleJournal(){
    if (this.state === 'journal'){
      $('journal').classList.remove('on');
      this.state = 'play';
      return;
    }
    if (this.state !== 'play') return;
    this.state = 'journal';
    const act = STORY.acts.find(a=>a.id===this.currentAct);
    $('journal-act').textContent =
      `Acto ${act ? STORY.acts.indexOf(act)+1 : 1}: ${act?.name||'El Exilio'} — “${act ? 'cada acto duplica lo que crees saber.' : ''}”`;
    const list = $('journal-list');
    list.innerHTML = '';
    const actives = this.quests.activeList();
    if (!actives.length) list.innerHTML = '<div class="qj-quest"><p>Sin misiones activas. Explora y habla con la gente.</p></div>';
    for (const q of actives){
      const div = document.createElement('div');
      div.className = 'qj-quest' + (q.type==='main' ? ' main-quest' : '');
      const objs = q.objectives.map(o=>{
        const pr = q.progress[o.id]||0, tot = o.amount||1, done = pr>=tot;
        return `<div class="qj-obj ${done?'done':''}">${done?'✔':'○'} ${o.text} ${o.amount?`(${pr}/${tot})`:''}</div>`;
      }).join('');
      div.innerHTML = `<span class="qj-type">[${q.type==='main'?'PRINCIPAL':'SECUNDARIA'}]</span>
        <h4>${q.title}</h4><p>${q.description}</p>${objs}`;
      list.appendChild(div);
    }
    if (Object.keys(this.quests.completed).length){
      const h = document.createElement('div');
      h.style.cssText = 'color:#8ad04a; font-size:.78rem; margin:8px 0 4px; letter-spacing:2px;';
      h.textContent = `COMPLETADAS (${Object.keys(this.quests.completed).length})`;
      list.appendChild(h);
      for (const id of Object.keys(this.quests.completed)){
        const d = document.createElement('div');
        d.className = 'qj-obj done';
        d.textContent = `✔ ${QUESTS[id]?.title || id}`;
        list.appendChild(d);
      }
    }
    // reputación
    const rep = $('journal-rep');
    rep.innerHTML = '<div style="color:#a08c68; font-size:.72rem; letter-spacing:2px; margin:10px 0 4px;">REPUTACIÓN</div>';
    for (const [id, f] of Object.entries(FACTIONS)){
      const v = this.rep.get(id);
      const tier = this.rep.tier(id);
      const pct = (v + 100) / 2; // -100..100 → 0..100
      rep.innerHTML += `<div class="qj-rep-row"><span style="color:${f.color}">${f.name}</span>
        <span class="bar"><i style="width:${pct}%; background:${f.color}"></i></span>
        <span>${tier.name} (${v})</span></div>`;
    }
    // F6.2: mascota — el gato de la portada (nivel 5) con renombrado
    const petBox = document.createElement('div');
    petBox.style.cssText = 'margin-top:12px; padding:8px; border:1px solid #6a5a3a; border-radius:6px; background:rgba(30,24,16,.5);';
    if (this.petOwned && this.pet){
      petBox.innerHTML = `<div style="color:#e8b23a; font-size:.72rem; letter-spacing:2px; margin-bottom:6px;">MASCOTA</div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.4rem;">🐱</span>
          <div style="flex:1;">
            <div style="color:#f0e4c8; font-weight:bold;">${this.pet.name}</div>
            <div style="color:#a08c68; font-size:.74rem;">Gato real · invulnerable · dice miau · acaríciale con E</div>
          </div>
          <button id="btn-rename-pet" style="background:#5a4a2a; color:#f0e4c8; border:1px solid #8a7a4a; border-radius:4px; padding:4px 8px; font-size:.78rem; cursor:pointer;">✏️ Nombre</button>
        </div>`;
      rep.appendChild(petBox);
      petBox.querySelector('#btn-rename-pet')?.addEventListener('click', ()=> this.renamePet());
    } else {
      petBox.innerHTML = `<div style="color:#6a5a3a; font-size:.78rem; font-style:italic;">🐾 Mascota: el gato de la portada se unirá a ti al alcanzar el nivel 5.</div>`;
      rep.appendChild(petBox);
    }
    $('journal').classList.add('on');
  }

  // ---------- MEMORIAS ----------
  playMemory(id){
    if (!this.memQueue.find(m=>m===id) && !this.memorySys.played.has(id)){
      this.memQueue.push(id);
    }
    this.showNextMemory();
  }
  // memoria disparada por reward/trigger externo (encola y muestra)
  showNextMemoryFromQuest(m){
    if (m?.id && !this.memorySys.played.has(m.id)) this.playMemory(m.id);
  }
  showNextMemory(){
    if (this.memoryShown || !this.memQueue.length) return;
    const id = this.memQueue.shift();
    const m = MEMORIES[id];
    if (!m) return;
    this.memoryShown = id;
    this.prevState = this.state === 'play' ? 'play' : this.state;
    this.state = 'memory';
    $('mem-icon').textContent = m.icon;
    $('mem-title').textContent = m.title;
    $('mem-text').textContent = m.text;
    $('memory').classList.add('on');
    // autocompletar tras duration
    clearTimeout(this._memT);
    this._memT = setTimeout(()=> this.closeMemory(), m.duration || 6000);
  }
  closeMemory(){
    if (!this.memoryShown) return;
    this.memorySys.play(this.memoryShown);
    if (!this.memQueue.length) this.memorySys.played.add(this.memoryShown); // ya registrado
    this.memoryShown = null;
    $('memory').classList.remove('on');
    if (this.state === 'memory') this.state = 'play';
    this.saveGame(true);
    // ¿más en cola?
    if (this.memQueue.length) this.showNextMemory();
  }

  // ---------- ACTOS ----------
  updateStory(){
    const st = this.rpgState();
    this.storySys.state = st;   // refrescar estado (nível/región cambian)
    this.memorySys.state = st;
    const out = this.storySys.update();
    if (out.newAct){
      this.currentAct = out.newAct.id;
      this.showActBanner(out.newAct);
      // memorias del acto nuevo
      for (const mid of out.newAct.memories || []) this.playMemory(mid);
    }
    for (const t of out.newMilestones) toast(`✦ Hito: ${t}`, 2600);
    const memId = this.memorySys.check();
    if (memId) this.playMemory(memId);
    // HUD acto
    const actEl = $('hud-act');
    const act = STORY.acts.find(a=>a.id===this.currentAct);
    if (act){
      actEl.style.display = 'block';
      actEl.textContent = `Acto ${STORY.acts.indexOf(act)+1} · ${act.name}`;
    }
  }
  showActBanner(act){
    const el = $('act-banner');
    $('act-banner-inner').innerHTML =
      `<div class="a1">ACTO ${STORY.acts.indexOf(act)+1}</div><div class="a2">${act.name}</div>`;
    el.classList.remove('show');
    void el.offsetWidth; // reiniciar animación
    el.classList.add('show');
    setTimeout(()=> el.classList.remove('show'), 4600);
    this.audio.play(SFX.level);
  }

  // HUD de misión activa (principal > primera secundaria)
  updateQuestHud(){
    const el = $('hud-quest');
    if (!this.quests){ el.style.display='none'; return; }
    const list = this.quests.activeList();
    if (!list.length){ el.style.display='none'; return; }
    const q = list[0];
    const nextObj = q.objectives.find(o=>(q.progress[o.id]||0) < (o.amount||1));
    el.style.display = 'block';
    el.innerHTML = `<b>📜 ${q.title}</b> — ${nextObj ? nextObj.text : '¡completar con el NPC!'}`;
  }

  // dibujo de NPCs + prompt de interacción (llamado desde draw)
  drawNpcs(){
    if (!this.npcs) return;
    const ctx = this.renderer.ctx, cam = this.cam;
    for (const n of this.npcs){
      n.draw(ctx, cam);
      if (n.canInteract(this.player)){
        const sx = n.x - cam.x, sy = n.y - cam.y;
        ctx.fillStyle = 'rgba(255,215,0,.9)';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E 💬', sx, sy - n.h/2 - 16);
      }
    }
  }

  interact(){
    const p = this.player;
    // 0a) F6.2/F6.3: gato mascota — menú con ACariciar / Portal / Nombre
    if (this.pet && Math.hypot(this.pet.x-p.x, this.pet.y-p.y) < 40){
      this.showPetMenu();
      return;
    }
    // 0b) F5: altar de jefe cercano → invocar (si no está vencido y hay nivel)
    if (this.world.altars?.length && !this.boss){
      for (const a of this.world.altars){
        if (Math.hypot(a.x-p.x, a.y-p.y) < 42){
          this.trySummonBoss(a);
          return;
        }
      }
    }
    // 0) NPC cercano → diálogo (F4, prioridad sobre critters)
    if (this.npcs){
      for (const n of this.npcs){
        if (n.canInteract(p)){ this.talkToNpc(n); return; }
      }
    }
    // 0.5) F6.3: cofre cercano → abrir su almacenamiento
    {
      const ptx = Math.floor(p.x/TILE), pty = Math.floor(p.y/TILE);
      for (let dy=-1; dy<=1; dy++) for (let dx=-2; dx<=2; dx++){
        const tx = ptx+dx, ty = pty+dy;
        if (this.world.get(tx,ty)===T.CHEST){
          this.openChest(tx, ty);
          return;
        }
      }
    }
    // 1) acariciar o capturar critter cercano (red seleccionada = captura)
    const sel = this.selectedItem();
    const selInfo = sel ? itemInfo(sel.key) : null;
    const hasNet = selInfo?.capture === true;
    for (const c of this.critters){
      if (!c.dead && Math.hypot(c.x-p.x, c.y-p.y) < 30){
        if (hasNet && !c.captured){
          this.captureCritter(c);
          return;
        }
        const was = c.petted;
        c.pet(this);
        // ver en colección también al acariciar
        this.registerCritterSeen(c.type);
        if (!was) this.questEvent('critter_petted', { id: c.type });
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
          this.questEvent('item_collected', { id: dr.key, amount: dr.n }); // F4
          toast(`+${dr.n} ${itemInfo(dr.key)?.name||''}`, 1200);
          took = true;
        }
      }
    }
    if (took) this.drops = this.drops.filter(d=>!d.dead);
  }

  // ---------- COLECCIÓN / CAPTURA (F3.4) ----------
  registerCritterSeen(type){
    if (!this.critterCollection) this.critterCollection = {};
    if (!this.critterCollection[type]){
      this.critterCollection[type] = { petted:true, captured:false };
    }
  }
  captureCritter(c){
    // la red se consume; el animalito va a tu colección
    const sel = this.selectedItem();
    if (!sel) return;
    this.inv.take(sel.key, 1);
    this.updateHotbar();
    c.captured = true;
    c.dead = true;
    if (!this.critterCollection) this.critterCollection = {};
    const isNew = !this.critterCollection[c.type];
    this.critterCollection[c.type] = { petted:true, captured:true };
    this.audio.play(SFX.capture);
    this.particles.burst(c.x, c.y-6, 12, '#a8e8c0', 60);
    this.floatTexts.add(c.x, c.y-18, '🥅', '#a8e8c0');
    const def = CRITTERS[c.type];
    const total = Object.keys(this.critterCollection).length;
    toast(isNew
      ? `¡${def.name} capturado! Colección: ${total}/${Object.keys(CRITTERS).length}`
      : `${def.name} capturado de nuevo (ya lo tenías)`, 2200);
    this.critters = this.critters.filter(q=>q!==c);
    this.saveGame(true);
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
    // F6.3: si un jefe te mata, DESAPARECE (estilo Terraria): tendrás que
    // volver al altar e invocarlo de nuevo para la revancha
    if (this.boss && !this.boss.dead){
      const name = this.boss.def.name;
      this.boss = null;
      this.showBossBar(false);
      this.enemies = this.enemies.filter(e => !e.summoned);
      this.audio.stopMenuMusic();   // F6.3: la música de batalla se corta
      toast(`💀 ${name} se ha retirado. Vuelve al altar para la revancha.`, 3200);
    }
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
    // F6: armas con durabilidad — estado del filo y durabilidad restante
    if (info.dur){
      if (it.dur === undefined) it.dur = info.dur;   // compat: armas anteriores al cambio
      const edge = this.inv._edgeState(it, info);
      const edgeTxt = { sharp:'Afilada', worn:'Desgastada', dull:'Embotada' }[edge];
      const edgeCol = { sharp:'#8ad04a', worn:'#e8b23a', dull:'#e05a3a' }[edge];
      stats += ` · Durabilidad <b style="color:${edgeCol};">${it.dur}/${info.dur}</b>`;
      stats += ` · <b style="color:${edgeCol};">Filo: ${edgeTxt}</b>`;
      if (edge==='worn') stats += ` <span style="color:#9a8a68;">(daño ×0.8)</span>`;
      if (edge==='dull') stats += ` <span style="color:#9a8a68;">(daño ×0.6)</span>`;
    }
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
          this.questEvent('item_crafted', { id: r.out }); // F4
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
    // F4: paneles narrativos
    $('btn-shop-close').addEventListener('click', ()=> this.closeShop());
    $('btn-journal-close').addEventListener('click', ()=> this.toggleJournal());
    $('btn-mem-close').addEventListener('click', ()=> this.closeMemory());
    // F5: cerrar el final → seguir jugando (modo libre post-final)
    $('ending-continue').addEventListener('click', ()=>{
      $('ending-overlay').style.display = 'none';
      this.state = 'play';
      toast('👑 El reino es tuyo. Puedes seguir explorando, cazando y completando misiones.', 4200);
    });
    // tocar el fondo cierra el diario y la tienda
    for (const [id, close] of [['journal', ()=>this.toggleJournal()], ['shop', ()=>this.closeShop()]]){
      $(id).addEventListener('pointerdown', e=>{ if (e.target.id===id) close(); });
    }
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
        // la regeneración del mundo de 100 zonas tarda unos segundos: avisar y ceder un frame
        toast(pv ? '📖 Reconstruyendo tu mundo de 100 zonas…' : '⚒️ Forjando un mundo de 100 zonas…', 6000);
        $('slots-list').style.pointerEvents = 'none';
        setTimeout(()=>{
          if (pv){ this.loadGame(s); $('slots').classList.remove('on'); }
          else { const seedVal = $('seed-input').value.trim(); this.newGame(seedVal, s); $('slots').classList.remove('on'); }
          $('slots-list').style.pointerEvents = '';
        }, 60);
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
      // la generación de 100 zonas tarda unos segundos: avisar y ceder un frame al render
      toast('⚒️ Forjando un mundo de 100 zonas…', 6000);
      $('btn-new').disabled = true;
      setTimeout(()=>{ this.newGame(seedVal, slot); $('btn-new').disabled = false; }, 60);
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
    // F6.3: CO-OP LOCAL — el Jugador 2 se une con su propio teclado
    $('btn-coop').addEventListener('click', ()=>{
      if (!this.player2){
        this.player2 = new Player(this.player.x - 30, this.player.y);
        this.player2.coop = true;
        this.player2.maxhp = 80; this.player2.hp = 80;   // algo más frágil
        toast('👥 ¡Jugador 2 unido! Flechas = mover/saltar · , = atacar/picar · . = colocar', 4200);
      } else {
        this.player2 = null;
        toast('👥 Jugador 2 se ha ido', 1800);
      }
      this.state = 'play';
      $('pause').classList.remove('on');
    });
    $('btn-tomenu').addEventListener('click', ()=>{
      this.saveGame();
      this.state='menu';
      $('pause').classList.remove('on'); $('hud').classList.remove('on');
      $('menu').classList.add('on');
      this.audio.stopMenuMusic();    // F6.3: en el menú no hay música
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
  // F6: portada animada — genera ascuas de lava sobre la imagen del menú.
  // Posiciones fijas del río de lava detectadas en la portada: izquierda
  // (x 0-20%, y 50-65%) y esquina inferior derecha (x 86-97%, y 75-92%).
  _spawnMenuEmbers(){
    const menu = $('menu');
    if (!menu || menu.querySelector('.menu-ember')) return;   // ya generadas
    const zones = [
      { x:[0.60, 0.71], y:[0.08, 0.30], n:12 },   // cascada de lava (derecha)
      { x:[0.00, 0.15], y:[0.43, 0.62], n:8 },   // río de lava izquierdo
    ];
    for (const z of zones){
      for (let i=0; i<z.n; i++){
        const e = document.createElement('span');
        e.className = 'menu-ember';
        const sz = 3 + Math.random()*5;
        e.style.left   = (z.x[0] + Math.random()*(z.x[1]-z.x[0]))*100 + '%';
        e.style.top    = (z.y[0] + Math.random()*(z.y[1]-z.y[0]))*100 + '%';
        e.style.width  = sz + 'px';
        e.style.height = sz + 'px';
        e.style.animationDuration = (3.2 + Math.random()*3.4) + 's';
        e.style.animationDelay    = (-Math.random()*6) + 's';
        menu.appendChild(e);
      }
    }
  }

  updateRecordLabel(){
    const r = Save.record();
    $('menu-record').textContent = r.score > 0 ? `${fmt(r.score)} pts · Nv ${r.level}` : '—';
  }

  // ---------- BUCLE ----------
  update(dt){
    this.time += dt;
    // ---- F6: ciclo día/noche LARGO (estilo Terraria): 90 min de día + 90 min de noche ----
    // 10800 s = 3 h reales el ciclo completo; dayTime sigue siendo 0-1
    const prevDayTime = this.dayTime ?? 0.25;
    this.dayTime = (this.dayTime + dt/10800) % 1;
    // cantidad de noche 0-1 para render/oscuridad (transición suave 0.42-0.58)
    const t = this.dayTime;
    this._nightAmt = t < 0.42 ? 0 : t < 0.58 ? (t-0.42)/0.16 : t < 0.98 ? 1 : 1-(t-0.98)/0.02;
    // avisos de transición (una vez por cruce)
    if (this.state === 'play'){
      if (prevDayTime < 0.52 && this.dayTime >= 0.52) toast('🌙 Cae la noche… los animalitos se esconden', 3000);
      if (prevDayTime < 0.98 && this.dayTime >= 0.98) toast('☀ Amanece… la luz quema a los no-muertos', 3000);
    }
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
    this._clockT = (this._clockT||0) + dt;
    if (this._clockT > 1){ this._clockT = 0; this.updateClock(); }  // F4.5: reloj HUD
    this._fpsAcc = (this._fpsAcc||0)+1;
    this._fpsT = (this._fpsT||0)+dt;
    if (this._fpsT >= 1){
      if (this.options.get('showFps')) $('hud-fps').textContent = `${Math.round(this._fpsAcc/this._fpsT)} fps`;
      this._fpsAcc=0; this._fpsT=0;
    }

    const p = this.player;
    const input = this.input.poll();
    p.update(dt, input, this.world, this);
    // F6.2: el gato mascota te sigue (no combate, invulnerable)
    if (this.pet) this.pet.update(dt, this.world, this);
    // F6.3: CO-OP — el Jugador 2 tiene su propio teclado:
    // flechas = mover/saltar, ',' = atacar/picar, '.' = colocar
    if (this.player2){
      const k = this.input.keys;
      const inp2 = {
        left: !!(k['ArrowLeft']), right: !!(k['ArrowRight']),
        jump: !!(k['ArrowUp']), down: !!(k['ArrowDown']),
        jumpPressed: !!k['ArrowUp'],
        dash: false, attack: !!k['Comma'], interactPressed: false,
      };
      this.player2.update(dt, inp2, this.world, this);
      // acción de picar/atacar del P2 (delante de él)
      if (inp2.attack && this.player2.attackCd <= 0){
        const p2 = this.player2;
        const front = { tx: Math.floor((p2.x + p2.face*22)/TILE), ty: Math.floor((p2.y+4)/TILE) };
        const ft = this.world.get(front.tx, front.ty);
        const near = this.enemies.some(e=>!e.dead && Math.hypot(e.x-p2.x, e.y-p2.y) < 34);
        if (near){
          this.player2.attackCd = 0.42;
          for (const e of this.enemies){
            if (!e.dead && Math.hypot(e.x-p2.x, e.y-p2.y) < 38 && Math.sign(e.x-p2.x) === p2.face){
              e.hurt(6, 4, p2.x, this);
              this.audio.play(SFX.hit);
              this.particles.burst(e.x, e.y-6, 5, '#fff', 60);
            }
          }
        } else if (ft !== T.AIR && ft !== T.WATER && TILE_DEF[ft]?.hard !== Infinity){
          const d = TILE_DEF[ft];
          if (!this._p2mine) this._p2mine = { x:front.tx, y:front.ty, hp: d.hp };
          if (this._p2mine.x!==front.tx || this._p2mine.y!==front.ty) this._p2mine = { x:front.tx, y:front.ty, hp: d.hp };
          this._p2mine.hp -= 14 * dt;
          this.player2.attackCd = 0.2;
          if (Math.random()<.25) this.audio.play(SFX.mine);
          if (this._p2mine.hp <= 0){
            this.breakTile(front.tx, front.ty);
            this._p2mine = null;
          }
        }
      }
      // P2 muerto → reaparece junto al P1 con vida completa
      if (this.player2.dead || this.player2.hp <= 0){
        this.player2.hp = this.player2.maxhp;
        this.player2.dead = false;
        this.player2.x = this.player.x - 24;
        this.player2.y = this.player.y - 10;
        this.player2.vx = 0; this.player2.vy = 0;
        this.player2.inv = 2;
        toast('👥 Jugador 2 reaparece junto a ti', 1600);
      }
    }
    // F6.3: portal del gato (cruzar = volver al primer punto de control)
    this.updatePortal(dt);

    // acciones
    const btnAttackHeld = this.input.btns.attack || this.input.mouseDown;
    if (btnAttackHeld){
      // F6: con un ARMA (espada) el botón siempre golpea — daña al jefe y a los
      // enemigos en el arco del golpe. Con pico/puños: minar, y atacar si hay
      // alguien delante (comportamiento anterior).
      const sel = this.selectedItem();
      const selInfo = sel ? itemInfo(sel.key) : null;
      const isSword = selInfo && selInfo.cat==='tool' && selInfo.kb && !selInfo.ranged && !selInfo.speed;
      if (isSword) this.attack();
      else {
        const near = this.enemies.some(e=>!e.dead && Math.hypot(e.x-p.x,e.y-p.y) < 42 && Math.abs(e.y-p.y)<26);
        if (near) this.attack();
        else this.mine(dt);
      }
    }
    if (this.input.rightDown) this.place();
    if (this.input.keys['KeyE']) this.interact();
    // F6.2: B alterna el modo construcción; animación suave de zoom
    if (this.input.keys['KeyB'] && !this._keyBHeld){
      this._keyBHeld = true;
      if (!this.buildMode) this.toggleBuildMode(true);
      else this.toggleBuildMode(false);
    }
    if (!this.input.keys['KeyB']) this._keyBHeld = false;
    this.buildZoom += ((this.buildMode ? 1 : 0) - this.buildZoom) * Math.min(1, 8*dt);
    this.renderer.scale = 1 + this.buildZoom * 0.35;   // zoom 1 → 1.35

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
          this.questEvent('item_collected', { id: dr.key, amount: dr.n }); // F4
        }
      }
    }
    this.drops = this.drops.filter(d=>!d.dead && d.t < 30);

    // flechas del jugador
    for (const pr of this.projectiles){
      pr.t += dt; pr.x += pr.vx*dt; pr.y += pr.vy*dt; pr.vy += 300*dt;
      if (this.world.solid(Math.floor(pr.x/TILE), Math.floor(pr.y/TILE))) pr.dead=true;
      // F5: flecha contra jefe
      if (this.boss && !this.boss.dead
          && Math.abs(this.boss.x-pr.x) < this.boss.w/2+6
          && Math.abs(this.boss.y-pr.y) < this.boss.h/2+6){
        this.boss.takeDamage(pr.dmg, pr.x - Math.sign(pr.vx)*10, this);
        pr.dead = true;
      }
      for (const e of this.enemies){
        if (!e.dead && Math.hypot(e.x-pr.x, e.y-pr.y) < 14){ e.hurt(pr.dmg, 4, pr.x - Math.sign(pr.vx)*10, this); pr.dead=true; }
      }
    }
    this.projectiles = this.projectiles.filter(pr=>!pr.dead && pr.t<3);

    // proyectiles enemigos
    for (const sh of this.enemyShots){
      sh.t += dt; sh.x += sh.vx*dt; sh.y += sh.vy*dt;
      if (!sh.boss) sh.vy += 240*dt;   // F5: los proyectiles de jefe viajan rectos (abanico)
      if (this.world.solid(Math.floor(sh.x/TILE), Math.floor(sh.y/TILE))) sh.dead=true;
      if (!p.dead && Math.abs(p.x-sh.x) < (sh.boss?10:8) && Math.abs(p.y-sh.y) < 12){
        p.damage(sh.dmg, this, sh.x, sh.y);
        sh.dead=true;
      }
    }
    this.enemyShots = this.enemyShots.filter(sh=>!sh.dead && sh.t<4);

    // enemigos / critters / NPCs
    for (const e of this.enemies) if (!e.dead) e.update(dt, this.world, this);
    // F5: jefe activo
    if (this.boss){
      if (this.boss.dead){
        this.boss = null;
        this.showBossBar(false);
        this.audio.stopMenuMusic();   // F6.3: fin de batalla → sin música
      } else {
        this.boss.update(dt, this.player, this.world, this);
        this.updateBossBar();
      }
    }
    this.enemies = this.enemies.filter(e=>!e.dead);
    for (const c of this.critters) c.update(dt, this.world, this);
    this.critters = this.critters.filter(c=>!c.dead);
    if (this.npcs){
      for (const n of this.npcs) n.update(dt, this.player, this.world);
      this.spawnNpcsAround();
    }
    // narrativa F4: actos, hitos, memorias (barato: cada 0.5 s)
    this._storyT = (this._storyT||0) + dt;
    if (this._storyT > 0.5){
      this._storyT = 0;
      this.updateStory();
    }

    this.particles.update(dt);
    this.floatTexts.update(dt);
    this.populateAround(p.x);

    // bioma actual (sigue al JUGADOR) + descubrimiento de zonas (F3.3)
    const ptx = Math.floor(p.x/TILE);
    const newBiome = this.world.biomeAt(ptx, Math.floor(p.y/TILE));
    // ¿región nueva descubierta? → "Zona N/100" + aviso de nivel recomendado
    const newRegion = this.world.discover(ptx);
    if (newRegion !== null && newRegion !== undefined){
      const rb = BIOMES[this.world.regions[newRegion].biomeId];
      toast(`🗺️ Zona ${newRegion+1}/100 — ${rb.name}`, 3200);
      if (rb.unlockLevel > this.level)
        toast(`⚠ Nivel recomendado: ${rb.unlockLevel} (tú: ${this.level})`, 3400);
      this.saveGame(true);
    }
    if (newBiome !== this.biome){
      this.biome = newBiome;
      this.zoneName = BIOMES[newBiome].name;
      this.updateBiomeChip();
      this.questEvent('biome_visited', { id: newBiome }); // F4: misiones de viaje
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
    const cptx = Math.floor(p.x/TILE), cpty = Math.floor(p.y/TILE);
    if (p.onGround && this.world.get(cptx, cpty-1)===T.AIR && !this.world.isUnderground(cptx,cpty)){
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

    // F6.2: simulación de agua viva (desborde/chorreo) — 1 paso cada 90 ms
    this._fluidT = (this._fluidT || 0) + dt;
    if (this._fluidT >= 0.09){
      this._fluidT = 0;
      this.world.stepFluid();
    }
    this.draw();
  }

  draw(){
    const ctx = this.renderer.ctx, cam = this.cam;
    // F6.2: zoom del modo construcción — escala centrada en el jugador
    const zs = this.renderer.scale ?? 1;
    if (zs > 1.001){
      const p = this.player;
      const cx = p.x - cam.x, cy = p.y - cam.y;       // jugador en pantalla
      const ox = cx - cx*zs, oy = cy - cy*zs;          // desplazamiento del zoom
      ctx.save();
      ctx.setTransform(DPR*zs, 0, 0, DPR*zs, DPR*ox, DPR*oy);
    }
    this._zoomed = zs > 1.001;
    this.renderer.drawBackground(ctx, cam, this.biome, this);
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
      const col = sh.boss ? (sh.color||'#ff2a6a') : '#9a8a78';   // F5: proyectiles de jefe con color propio
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(sh.x-cam.x, sh.y-cam.y, sh.boss?5:3.5, 0, Math.PI*2); ctx.fill();
      if (sh.boss){   // halo del proyectil de jefe
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(sh.x-cam.x, sh.y-cam.y, 7, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(sh.x-cam.x, sh.y-cam.y, 4, 0, Math.PI*2); ctx.fill();
      }
      ctx.fillStyle='rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.arc(sh.x-cam.x+1, sh.y-cam.y+1, 1.5, 0, Math.PI*2); ctx.fill();
    }
    for (const c of this.critters) c.draw(ctx, cam, this);
    if (this.pet) this.pet.draw(ctx, cam, this);   // F6.2: gato mascota
    for (const e of this.enemies) e.draw(ctx, cam, this);
    if (this.boss && !this.boss.dead) this.boss.draw(ctx, cam, this);
    this.drawNpcs(); // F4: NPCs + prompt E
    // F5: prompt de altar de jefe cercano
    if (this.world.altars?.length && !this.boss && this.state==='play'){
      for (const a of this.world.altars){
        if (Math.hypot(a.x-this.player.x, a.y-this.player.y) < 42){
          const done = this.bossesDefeated?.[a.boss];
          const ctx = this.renderer.ctx;
          ctx.fillStyle = done ? 'rgba(150,150,150,.8)' : 'rgba(200,160,255,.95)';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(done ? '✝ descansó' : 'E ⚔ despertar', a.x - this.cam.x, a.y - this.cam.y - 26);
          ctx.textAlign = 'left';
          break;
        }
      }
    }
    this.player.draw(ctx, cam, this);
    // F6.3: Jugador 2 — mismo sprite con paleta azul y etiqueta "P2"
    if (this.player2 && !this.player2.dead){
      const p2 = this.player2, c = cam;
      ctx.save();
      ctx.translate(p2.x-c.x, p2.y-c.y);
      // aura + etiqueta
      ctx.fillStyle='rgba(120,170,255,.18)';
      ctx.beginPath(); ctx.ellipse(0, p2.h/2, 10, 4, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='#9fc4ff'; ctx.font='bold 8px sans-serif'; ctx.textAlign='center';
      ctx.fillText('P2', 0, -p2.h/2 - 6);
      ctx.textAlign='left';
      ctx.restore();
      // cuerpo (reusar el draw del Player con filtro de color via globalCompositeOperation)
      ctx.save();
      ctx.globalAlpha = 0.95;
      p2.face = p2.face || 1;
      // dibujar con tinte: primero el sprite normal, luego una capa azul suave
      const px = p2.x-c.x, py = p2.y-c.y;
      ctx.translate(px, py);
      ctx.scale(p2.face < 0 ? -1 : 1, 1);
      // mini-sprite propio (cuerpo azulado)
      ctx.fillStyle = p2.hurtT>0 ? '#e05a3a' : '#4a6a9a';
      ctx.fillRect(-6, -12, 12, 20);                     // torso
      ctx.fillStyle = '#e8d8c8';
      ctx.beginPath(); ctx.arc(0, -14, 5, 0, Math.PI*2); ctx.fill();  // cabeza
      ctx.fillStyle = '#4a6a9a';
      ctx.fillRect(-6, 8, 5, 5); ctx.fillRect(1, 8, 5, 5);            // piernas
      const sw = Math.sin(p2.walkAnim*10)* (Math.abs(p2.vx)>10?3:0);
      ctx.fillRect(-6+sw, 13, 4, 3); ctx.fillRect(2-sw, 13, 4, 3);    // pies al andar
      ctx.restore();
      // barra de vida del P2 (encima de su cabeza)
      const hpw = 26, hpx = p2.x-c.x - hpw/2, hpy = p2.y-c.y - p2.h/2 - 16;
      ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(hpx-1, hpy-1, hpw+2, 5);
      ctx.fillStyle='#6a9ae0'; ctx.fillRect(hpx, hpy, hpw * Math.max(0,p2.hp/p2.maxhp), 3);
    }
    this.drawPortal(ctx);          // F6.3: portal del gato
    this.particles.draw(ctx, cam);
    this.floatTexts.draw(ctx, cam);

    this.renderer.drawLighting(ctx, this.world, cam, this);
    this.renderer.drawPlayerGlow(ctx, cam, this.player, this.world, this.biome);
    this.renderer.drawWeather(ctx);
    this.renderer.drawWindLeaves(ctx, cam);   // F6: hojas arrastradas por el viento
    this.renderer.drawVibrance(ctx);
    // F6.2: restaurar la transformación antes del HUD (joystick/grid UI)
    if (this._zoomed) ctx.restore();
    if (this.buildMode) this.drawBuildGrid(ctx);
    this.drawJoystick(ctx);
  }

  // F6.2: cuadrícula de construcción estilo Terraria — recuadros colocables
  // alrededor del jugador, casilla tocada resaltada
  drawBuildGrid(ctx){
    const p = this.player, cam = this.cam;
    const R = 4;   // radio del grid en celdas (9×9)
    const ptx = Math.floor(p.x/TILE), pty = Math.floor(p.y/TILE);
    const zs = this.renderer.scale ?? 1;
    ctx.save();
    if (zs > 1.001){
      const cx = p.x - cam.x, cy = p.y - cam.y;
      ctx.setTransform(DPR*zs, 0, 0, DPR*zs, DPR*(cx - cx*zs), DPR*(cy - cy*zs));
    }
    for (let dy=-R; dy<=R; dy++){
      for (let dx=-R; dx<=R; dx++){
        const tx = ptx+dx, ty = pty+dy;
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist > R+1) continue;                      // grid romboidal (Terraria)
        if (!this.world.inBounds(tx,ty)) continue;
        const it = this.selectedItem();
        const info = it ? itemInfo(it.key) : null;
        const tileId = info && info.cat==='tile' ? parseInt(info.id) : -1;
        const ok = tileId>=0 && this._canPlaceAt(tx,ty,tileId,TILE_DEF[tileId]) && it.n>0;
        const sx = tx*TILE - cam.x, sy = ty*TILE - cam.y;
        // recuadro
        ctx.strokeStyle = ok ? 'rgba(160,255,170,.55)' : 'rgba(255,110,110,.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx+0.5, sy+0.5, TILE-1, TILE-1);
        // celda tocada/actual: relleno suave
        if (this.buildDrag && this.buildDrag.tx===tx && this.buildDrag.ty===ty){
          ctx.fillStyle = ok ? 'rgba(160,255,170,.35)' : 'rgba(255,110,110,.3)';
          ctx.fillRect(sx+1, sy+1, TILE-2, TILE-2);
        }
      }
    }
    // alcance circular suave alrededor del jugador
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    ctx.arc(p.x-cam.x, p.y-cam.y, (R+0.5)*TILE, 0, Math.PI*2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // etiqueta (fuera del zoom, es UI)
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🧱 CONSTRUIR — toca una casilla · B/botón para salir', this.renderer.w/2, 26);
    ctx.textAlign = 'left';
  }

  drawJoystick(ctx){
    // QOL: joystick de 1 eje — el knob SOLO se desplaza horizontalmente
    // (derecha = derecha, izquierda = izquierda, nunca invertido) y vuelve al centro
    const j = this.input.joy;
    const knob = $('joy-knob');
    const home = this.input._joyHome;
    if (!knob || !home) return;
    if (j.active){
      // posición del knob: base + dx limitado (eje X únicamente)
      const kx = home.x + clamp(j.dx, -34, 34);
      knob.style.left = (kx-22)+'px';
      knob.style.top = (home.y-22)+'px';
      knob.style.display='block';
    } else {
      knob.style.left = (home.x-22)+'px';
      knob.style.top = (home.y-22)+'px';
    }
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
game._spawnMenuEmbers();
// F6.3: la música épica YA NO suena en el menú — solo durante las batallas
// de jefe (trySummonBoss la arranca; victoria/derrota la cortan)

let last = performance.now();
function loop(now){
  const dt = Math.min((now - last)/1000, 0.05);
  last = now;
  game.update(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
