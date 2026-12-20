// ============================================================
// ROTTEN EMPIRE — Fase 2 · input.js
// Teclado + ratón (escritorio) y joystick virtual + botones (móvil)
// ============================================================
import { clamp } from './utils.js';

export class Input {
  constructor(canvas, game){
    this.canvas = canvas; this.game = game;
    this.keys = {};
    this.jumpPressed = false;   // edge (se consume)
    this.dashPressed = false;
    // ratón
    this.mouseX=0; this.mouseY=0; this.mouseDown=false; this.rightDown=false; this.mouseActive=false;
    // táctil
    this.touchUI = { moveX:0, jump:false, jumpEdge:false, dash:false, down:false };
    this.isMobile = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.joy = { active:false, id:null, baseX:0, baseY:0, dx:0, dy:0, x:0, y:0 };
    this.btns = {};       // id → estado
    this._bind();
    this._setupMobile();
  }

  _bind(){
    addEventListener('keydown', e=>{
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (['Space','ArrowUp','KeyW'].includes(e.code)) { this.jumpPressed = true; e.preventDefault(); }
      if (['ShiftLeft','ShiftRight','KeyQ'].includes(e.code)) this.dashPressed = true;
      if (['Tab','KeyI'].includes(e.code)) {
        // Tab = mochila · I = crafteo alternativo no; I también mochila
        this.game.toggleBag(); e.preventDefault();
      }
      if (e.code==='KeyC') this.game.toggleCraft();
      if (e.code==='KeyJ') this.game.toggleJournal(); // F4: diario de misiones
      if (e.code==='Escape'){
        // cerrar en cascada: opciones > tienda > diario > mochila > crafteo > diálogo > pausa
        const g = this.game;
        if (g.state==='craft'){ g.toggleCraft(); }
        else if (g.state==='bag'){ g.toggleBag(); }
        else if (g.state==='options'){ g.toggleOptions(); }
        else if (g.state==='shop'){ g.closeShop(); }
        else if (g.state==='journal'){ g.toggleJournal(); }
        else if (g.state==='dialogue'){ g.closeDialogue(); }
        else if (g.state==='memory'){ g.closeMemory(); }
        else g.togglePause();
      }
      if (e.code==='KeyM') this.game.toggleMobileUI();
      if (e.code==='KeyE'){
        // E: hablar con NPC / acariciar / recoger (solo en juego, no en paneles)
        if (this.game.state==='play') this.game.interact();
        else if (this.game.state==='dialogue'){
          // E en diálogo = botón "continuar/cerrar" (primera opción visible)
          const btn = document.querySelector('#dlg-options .dlg-option');
          if (btn) btn.click();
        }
      }
      if (e.code==='KeyF') this.game.eatSelected(); // comer de la hotbar
      // hotbar 1-9
      if (/^Digit[1-9]$/.test(e.code)) this.game.selectSlot(parseInt(e.code[5])-1);
    });
    addEventListener('keyup', e=>{ this.keys[e.code] = false; });
    // Ratón
    this.canvas.addEventListener('mousemove', e=>{
      const r = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left; this.mouseY = e.clientY - r.top;
      this.mouseActive = true;
    });
    this.canvas.addEventListener('mousedown', e=>{
      this.game.audio.ensure(); // desbloquear audio con gesto
      // F6.2: modo construcción — el tap va a la casilla del grid
      if (this.game.buildMode && e.button===0){
        const cell = this.game.buildCellAt(e.clientX, e.clientY);
        this.game.buildDrag = cell;
        this.mouseDown = 'build';   // marca para el arrastre en serie
        this._lastBuildTx = cell.tx; this._lastBuildTy = cell.ty;
        this.game.placeAt(cell.tx, cell.ty);
        return;
      }
      if (e.button===0) this.mouseDown = true;
      if (e.button===2) this.rightDown = true;
    });
    addEventListener('mousemove', e=>{
      // F6.2: arrastrar coloca en serie en modo construcción
      if (this.game.buildMode && this.mouseDown === 'build'){
        const r = this.canvas.getBoundingClientRect();
        const cell = this.game.buildCellAt(e.clientX, e.clientY);
        this.game.buildDrag = cell;
        if (cell.tx !== this._lastBuildTx || cell.ty !== this._lastBuildTy){
          this._lastBuildTx = cell.tx; this._lastBuildTy = cell.ty;
          this.game.placeAt(cell.tx, cell.ty);
        }
      }
    });
    addEventListener('mouseup', e=>{
      if (this.game.buildMode && e.button===0){
        this.mouseDown = false;
        this.game.buildDrag = null;
        this._lastBuildTx = this._lastBuildTy = null;
        return;
      }
      if (e.button===0) this.mouseDown = false;
      if (e.button===2) this.rightDown = false;
    });
    this.canvas.addEventListener('contextmenu', e=> e.preventDefault());
    // Rueda: cambiar slot
    addEventListener('wheel', e=>{
      if (this.game.state==='play') this.game.scrollSlot(Math.sign(e.deltaY));
    }, { passive:true });
  }

  // Estado consolidado para el jugador
  poll(){
    const k = this.keys;
    const mv = (k['KeyA']||k['ArrowLeft']?-1:0) + (k['KeyD']||k['ArrowRight']?1:0) + this.joyMove();
    const jumpHeld = !!(k['Space']||k['KeyW']||k['ArrowUp']) || this.touchUI.jump;
    const inp = {
      left: mv < -0.3, right: mv > 0.3,
      jump: jumpHeld,
      down: !!(k['KeyS']||k['ArrowDown']) || this.touchUI.down,   // F6.2: sumergirse al nadar
      jumpPressed: this.jumpPressed || this.touchUI.jumpEdge,
      dash: (k['ShiftLeft']||k['ShiftRight']||k['KeyQ']) || this.touchUI.dash,
      attack: this.mouseDown || this.btns.attack,
      interactPressed: false,
    };
    this.jumpPressed = false; this.touchUI.jumpEdge = false;
    // F6.2: mantener COLOCAR entra en modo construcción (zoom + grid)
    if (this._placeHold && !this.game.buildMode){
      this._placeHoldLong = (this._placeHoldLong || 0) + 1/60;
      if (this._placeHoldLong >= 0.35){
        this._placeHold = false; this._placeHoldLong = null;
        this.game.toggleBuildMode(true);
      }
    }
    return inp;
  }

  joyMove(){
    if (!this.joy.active) return 0;
    const sens = this.game?.options?.get('joySens') ?? 1;
    // QOL: joystick de 1 eje — SOLO izquierda/derecha (dy ignorado),
    // mover el dedo a la derecha → personaje a la derecha (nunca invertido)
    const dx = this.joy.dx;
    if (Math.abs(dx) < 8) return 0;   // zona muerta
    return clamp((dx / 44) * sens, -1, 1);
  }

  // ---------- MÓVIL ----------
  _setupMobile(){
    const c = this.canvas;
    // QOL: joystick FIJO visible abajo-izquierda, solo eje X (izquierda/derecha).
    // Toques en la zona izquierda lo controlan; derecha = mover derecha (nunca invertido).
    const JOY_HOME = ()=>({ x: 96, y: Math.max(innerHeight-110, 120) }); // centro de la base
    const joyEl = document.getElementById('joy-base'), knobEl = document.getElementById('joy-knob');
    if (joyEl && knobEl){
      const home = JOY_HOME();
      joyEl.style.left = (home.x-52)+'px'; joyEl.style.top = (home.y-52)+'px';
      joyEl.style.display = 'block';
      knobEl.style.left = (home.x-22)+'px'; knobEl.style.top = (home.y-22)+'px';
      knobEl.style.display = 'block';
      this._joyHome = home;
    }
    c.addEventListener('touchstart', e=>{
      this.game.audio.ensure();
      // F6.2: modo construcción — el toque coloca en la casilla del grid
      if (this.game.buildMode){
        e.preventDefault();
        const r = c.getBoundingClientRect();
        const t = e.changedTouches[0];
        const cell = this.game.buildCellAt(t.clientX, t.clientY);
        this.game.buildDrag = cell;
        this._lastBuildTx = cell.tx; this._lastBuildTy = cell.ty;
        this.game.placeAt(cell.tx, cell.ty);
        this._buildTouchId = t.identifier;
        return;
      }
      for (const t of e.changedTouches){
        // zona del joystick: mitad izquierda de la pantalla
        if (t.clientX < innerWidth*0.45 && !this.joy.active){
          this.joy.active=true; this.joy.id=t.identifier;
          this.joy.baseX = this._joyHome ? this._joyHome.x : t.clientX;
          this.joy.baseY = this._joyHome ? this._joyHome.y : t.clientY;
          this.joy.x=this.joy.baseX; this.joy.y=this.joy.baseY; this.joy.dx=0; this.joy.dy=0;
        }
      }
    }, { passive:true });
    c.addEventListener('touchmove', e=>{
      // F6.2: arrastrar en modo construcción coloca en serie
      if (this.game.buildMode){
        e.preventDefault();
        for (const t of e.changedTouches){
          if (t.identifier !== this._buildTouchId) continue;
          const cell = this.game.buildCellAt(t.clientX, t.clientY);
          this.game.buildDrag = cell;
          if (cell.tx !== this._lastBuildTx || cell.ty !== this._lastBuildTy){
            this._lastBuildTx = cell.tx; this._lastBuildTy = cell.ty;
            this.game.placeAt(cell.tx, cell.ty);
          }
        }
        return;
      }
      for (const t of e.changedTouches){
        if (this.joy.active && t.identifier===this.joy.id){
          this.joy.x=t.clientX; this.joy.y=t.clientY;
          this.joy.dx = clamp(t.clientX - this.joy.baseX, -60, 60);
          this.joy.dy = clamp(t.clientY - this.joy.baseY, -60, 60);
        }
      }
      e.preventDefault();
    }, { passive:false });
    const joyEnd = e=>{
      // F6.2: fin del toque de construcción
      if (this.game.buildMode){
        this.game.buildDrag = null;
        this._buildTouchId = null;
        this._lastBuildTx = this._lastBuildTy = null;
        return;
      }
      for (const t of e.changedTouches){
        if (this.joy.active && t.identifier===this.joy.id){
          this.joy.active=false; this.joy.dx=0; this.joy.dy=0;
        }
      }
    };
    c.addEventListener('touchend', joyEnd, { passive:true });
    c.addEventListener('touchcancel', joyEnd, { passive:true });

    // Botones virtuales DOM (creados por main.js)
    this._bindBtn('btn-jump', ()=>{ this.touchUI.jump=true; this.touchUI.jumpEdge=true; },
                          ()=>{ this.touchUI.jump=false; });
    this._bindBtn('btn-attack', ()=>{ this.btns.attack=true; this.game.mobileAttack(); },
                          ()=>{ this.btns.attack=false; });
    // F6.2: botón COLOCAR — tap = 1 colocación; MANTENER = modo construcción
    // con zoom y cuadrícula (Terraria); dentro del modo, tap = colocar casilla
    this._bindBtn('btn-place', ()=>{
      if (this.game.buildMode){ this.game.toggleBuildMode(false); return; }
      this.game.place(); this._placeHold = true; this._placeT = 0; this._placeHoldLong = 0;
    }, ()=>{ this._placeHold = false; this._placeHoldLong = null; });
    this._bindBtn('btn-dash',  ()=>{ this.touchUI.dash=true; },
                          ()=>{ this.touchUI.dash=false; });
    this._bindBtn('btn-craft', ()=>{ this.game.toggleCraft(); },
                          ()=>{});
    this._bindBtn('btn-bag',   ()=>{ this.game.toggleBag(); },
                          ()=>{});
    this._bindBtn('btn-pet',   ()=>{ this.game.interact(); },
                          ()=>{});
    this._bindBtn('btn-journal', ()=>{ this.game.toggleJournal(); },
                          ()=>{});
  }

  _bindBtn(id, downFn, upFn){
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', e=>{ e.preventDefault(); this.game.audio.ensure(); downFn(); }, { passive:false });
    el.addEventListener('touchend',   e=>{ e.preventDefault(); upFn(); }, { passive:false });
    // soporte ratón también (pruebas)
    el.addEventListener('mousedown', e=>{ e.preventDefault(); downFn(); });
    el.addEventListener('mouseup',   e=>{ e.preventDefault(); upFn(); });
  }
}
