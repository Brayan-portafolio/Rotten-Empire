// ============================================================
// ROTTEN EMPIRE — Fase 5 · boss.js
// Jefes con fases, patrones de ataque y muerte con recompensas
// ============================================================
import { BOSS_DEF, LOOT, T } from './data.js';
import { Enemy } from './entities.js';
import { TILE } from './world.js';
import { toast } from './systems.js';
import { clamp } from './utils.js';

// ============================================================
// BOSS — entidad de jefe (fases por % de vida, patrones por fase)
// ============================================================
export class Boss {
  constructor(id, x, y){
    const d = BOSS_DEF[id];
    this.id = id; this.def = d;
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.w = d.w; this.h = d.h;
    this.hp = d.hp; this.maxhp = d.hp;
    this.phase = 0;                 // 0,1,2 → patterns[phase]
    this.state = 'intro';           // intro → fight
    this.introT = 2.2;              // presentación (invulnerable mientras tanto)
    this.dir = -1;
    this.onGround = false;
    this.hurtT = 0; this.dead = false;
    this.animT = Math.random()*10;
    // timers de patrón
    this.jumpCd = 1; this.dashCd = 2; this.shotCd = 1.5; this.summonCd = 5;
    this.dashT = 0; this.dashDir = -1;
    this.shakeT = 0;
  }

  get pattern(){ return this.def.patterns[this.phase]; }

  takeDamage(dmg, fromX, game){
    if (this.state === 'intro' || this.dead) return false;
    this.hp -= dmg;
    this.hurtT = 0.15;
    // número de daño flotante (patrón onPlayerAttack → takeDamage → showDamageNumber)
    game.floatTexts.add(this.x + (Math.random()*20-10), this.y - this.h/2 - 6, '-'+dmg, '#ff6a4a');
    game.particles.burst(this.x, this.y, 6, this.def.color, 90);
    game.sfx('hit');
    // knockback mínimo: los jefes pesan
    this.vx = Math.sign(this.x-fromX) * 40;
    if (this.hp <= 0){ this.die(game); return true; }
    // avance de fase al cruzar umbral (66% / 33%)
    const ratio = this.hp / this.maxhp;
    const want = ratio <= .33 ? 2 : ratio <= .66 ? 1 : 0;
    if (want > this.phase){
      this.phase = want;
      this.shakeT = 0.6;
      game.sfx('kill');
      game.particles.burst(this.x, this.y, 26, this.def.color, 150);
      game.floatTexts.add(this.x, this.y - this.h/2 - 22, 'FASE '+(this.phase+1), '#ffd700');
      if (typeof document !== 'undefined') toast('⚔ ' + this.def.name + ' entra en fase ' + (this.phase+1) + '…', 2000);
    }
    return true;
  }

  die(game){
    this.dead = true;
    game.sfx('kill');
    game.particles.burst(this.x, this.y, 40, this.def.color, 180);
    game.particles.burst(this.x, this.y, 30, '#ffd700', 140);
    game.gainXP(this.def.xp);
    game.spawnCoins(this.x, this.y, this.def.coins[0] + Math.floor(Math.random()*(this.def.coins[1]-this.def.coins[0]+1)));
    // loot garantizado por tabla del jefe
    for (const l of this.def.loot){
      if (Math.random() < l.p){
        const n = l.n[0] + Math.floor(Math.random()*(l.n[1]-l.n[0]+1));
        if (n > 0) game.spawnDrop(this.x, this.y, l.key, n);
      }
    }
    // evento de misión (kill boss)
    game.questEvent?.('enemy_killed', { id: this.id });
    game.onBossDefeated?.(this);
  }

  update(dt, player, world, game){
    if (this.dead) return;
    this.animT += dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.shakeT > 0) this.shakeT -= dt;

    // presentación: cae al suelo, no ataca
    if (this.state === 'intro'){
      this.introT -= dt;
      if (this.introT <= 0) this.state = 'fight';
    }
    const P = this.pattern;
    const fighting = this.state === 'fight';
    const dx = player.x - this.x;
    const dist = Math.abs(dx);

    // ---- física común ----
    this.vy += 900*dt;
    // pared / suelo por tiles (como Enemy, pero caja grande)
    const feetY = Math.floor((this.y + this.h/2 + 1)/TILE);
    const x0 = Math.floor((this.x - this.w/2 + 4)/TILE), x1 = Math.floor((this.x + this.w/2 - 4)/TILE);
    this.onGround = false;
    for (let tx = x0; tx <= x1; tx++){
      if (world.solid(tx, feetY)){
        this.y = feetY*TILE - this.h/2 - 0.1; this.vy = 0; this.onGround = true; break;
      }
    }
    for (const side of [-1, 1]){
      const sx = Math.floor((this.x + side*(this.w/2+2))/TILE);
      const sy = Math.floor(this.y/TILE);
      if (world.solid(sx, sy)){
        this.x -= side * 2; this.vx = 0;
        if (this.dashT > 0) this.dashT = 0;    // choque corta la carga
      }
    }
    this.x += this.vx*dt; this.y += this.vy*dt;

    if (!fighting) return;
    this.dir = Math.sign(dx) || this.dir;

    // ---- dash (carga horizontal) ----
    if (P.dash){
      this.dashCd -= dt;
      if (this.dashCd <= 0 && this.onGround && dist < P.dash.dist + 120){
        this.dashCd = P.dash.cd;
        this.dashT = 0.55; this.dashDir = this.dir;
        game.sfx('dash');
      }
      if (this.dashT > 0){
        this.dashT -= dt;
        this.vx = this.dashDir * P.dash.spd;
        // estela
        if (Math.random() < .5) game.particles.burst(this.x, this.y, 2, this.def.color, 30);
      } else {
        this.vx = Math.sign(dx) * P.speed;   // persigue
      }
    } else {
      this.vx = Math.sign(dx) * P.speed;
    }

    // ---- salto ----
    if (P.jump && this.onGround){
      this.jumpCd -= dt;
      if (this.jumpCd <= 0){
        this.jumpCd = P.jump.cd;
        this.vy = -P.jump.vy;
        this.vx = Math.sign(dx) * P.speed * 1.4;
      }
    }

    // ---- proyectiles en abanico ----
    if (P.shots){
      this.shotCd -= dt;
      if (this.shotCd <= 0){
        this.shotCd = P.shots.cd;
        const n = P.shots.n, spread = P.shots.spread;
        const baseA = Math.atan2((player.y-6) - this.y, player.x - this.x);
        for (let i = 0; i < n; i++){
          const a = baseA + (n===1 ? 0 : -spread + (2*spread)*i/(n-1));
          game.enemyShots.push({
            x: this.x, y: this.y - this.h*0.2, t: 0, from: this.id,
            vx: Math.cos(a)*P.shots.spd, vy: Math.sin(a)*P.shots.spd,
            dmg: P.shots.dmg, color: P.shots.color, boss: true, r: 5,
          });
        }
        game.sfx('shot');
      }
    }

    // ---- invocar esbirros ----
    if (P.summon){
      this.summonCd -= dt;
      if (this.summonCd <= 0){
        this.summonCd = P.summon.cd;
        for (let i = 0; i < P.summon.n; i++){
          const side = Math.random()<.5?-1:1;
          game.enemies.push(new Enemy(P.summon.id, this.x + side*(40+Math.random()*60), this.y - 30));
        }
        game.particles.burst(this.x, this.y-20, 14, '#c8a0ff', 110);
        game.floatTexts.add(this.x, this.y - this.h, '¡Invoca!', '#c8a0ff');
      }
    }

    // ---- daño por contacto ----
    if (!player.dead && Math.abs(player.x-this.x) < (player.w+this.w)/2
        && Math.abs(player.y-this.y) < (player.h+this.h)/2){
      player.damage(this.def.dmg, game, this.x, this.y, 'phys');
    }
  }

  // barra de vida del jefe (la dibuja main en HUD superior)
  draw(ctx, cam, game){
    const sx = this.x - cam.x, sy = this.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    const sq = this.hurtT > 0;
    const c = sq ? '#fff' : this.def.color;
    const sh = this.shakeT > 0 ? (Math.random()*4-2) : 0;
    ctx.translate(sh, 0);

    if (this.id === 'ancestral_slime'){
      // limo gigante: blob con núcleo
      const wob = Math.sin(this.animT*4)*0.06 + (this.onGround?0:.12);
      const w = this.w*(1+wob), h = this.h*(1-wob*.6);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-w/2, h/2);
      ctx.quadraticCurveTo(-w/2, -h*0.95, 0, -h/2);
      ctx.quadraticCurveTo(w/2, -h*0.95, w/2, h/2);
      ctx.closePath(); ctx.fill();
      // núcleo brillante (ojo del bosque viejo)
      const eye = this.phase >= 1 ? '#ffdf6a' : '#2a4a1a';
      ctx.fillStyle = sq ? '#fff' : eye;
      ctx.beginPath(); ctx.ellipse(0, 0, w*0.16, h*0.2, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.3)';
      ctx.beginPath(); ctx.ellipse(-w*0.22,-h*0.3, w*0.12, h*0.08, -.4, 0, Math.PI*2); ctx.fill();
      // burbujas de fase 3
      if (this.phase === 2){
        ctx.fillStyle='rgba(138,232,106,.5)';
        for (let i=0;i<3;i++){
          const bx = Math.sin(this.animT*2+i*2)*w*0.25, by = ((this.animT*18+i*20)%h)-h/2;
          ctx.beginPath(); ctx.arc(bx, by, 2.5, 0, Math.PI*2); ctx.fill();
        }
      }
    }
    else if (this.id === 'sand_stalker'){
      // escaraviña de arena: cuerpo segmentado + fauces
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, 0, this.w/2, this.h/2, 0, 0, Math.PI*2); ctx.fill();
      // segmentos de cola
      for (let i=1;i<=3;i++){
        const tx = -this.dir*i*9;
        ctx.beginPath(); ctx.ellipse(tx, Math.sin(this.animT*6+i)*2, this.w*0.18*(1-i*0.2), this.h*0.16*(1-i*0.2), 0, 0, Math.PI*2); ctx.fill();
      }
      // fauces abiertas
      const jaw = Math.sin(this.animT*8)*3;
      ctx.fillStyle = sq?'#fff':'#3a2a10';
      ctx.beginPath();
      ctx.moveTo(this.dir*this.w*0.5, -6+jaw); ctx.lineTo(this.dir*this.w*0.72, 0); ctx.lineTo(this.dir*this.w*0.5, 8-jaw);
      ctx.closePath(); ctx.fill();
      // ojos
      ctx.fillStyle = this.phase===2 ? '#ff4a4a' : '#ffd76a';
      ctx.fillRect(this.dir*this.w*0.3-2, -6, 4, 4);
      // cresta de fase 3
      if (this.phase >= 1){
        ctx.fillStyle = 'rgba(232,207,138,.6)';
        for (let i=0;i<4;i++) ctx.fillRect(-this.w*0.3+i*6, -this.h*0.5-4-Math.sin(this.animT*10+i)*2, 3, 6);
      }
    }
    else if (this.id === 'fallen_champion'){
      // caballero espectral: armadura + capa + espada
      const walk = Math.sin(this.animT*7)*2;
      ctx.fillStyle = c;
      ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h*0.72);          // peto
      ctx.fillRect(-this.w/2+2, -this.h/2-6, this.w-4, 8);               // hombreras
      // capa desgarrada
      ctx.fillStyle = sq?'#fff':'#3a3a52';
      ctx.beginPath();
      ctx.moveTo(-this.dir*this.w*0.4, -this.h*0.4);
      ctx.quadraticCurveTo(-this.dir*this.w*0.8+walk, 6, -this.dir*this.w*0.5, this.h/2+4);
      ctx.lineTo(-this.dir*this.w*0.2, this.h/2);
      ctx.closePath(); ctx.fill();
      // yelmo vacío con luz
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -this.h/2+2, 7, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = this.phase===2 ? '#ff4a4a' : '#b8c8ff';
      ctx.fillRect(-4, -this.h/2, 8, 2);                                  // ranura
      // espada espectral
      ctx.strokeStyle = sq?'#fff':'#d8e4ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(this.dir*this.w*0.5, -4); ctx.lineTo(this.dir*this.w*0.5 + this.dir*16, -14); ctx.stroke();
      // piernas
      ctx.fillStyle=c;
      ctx.fillRect(-6, this.h*0.22, 5, 8+walk); ctx.fillRect(2, this.h*0.22, 5, 8-walk);
    }
    else if (this.id === 'void_spawn'){
      // horror del pacto: masa flotante con tentáculos y ojos múltiples
      const float2 = Math.sin(this.animT*2.5)*4;
      ctx.translate(0, float2);
      // aura del vacío
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, this.w*0.9);
      g.addColorStop(0, 'rgba(200,138,255,.35)'); g.addColorStop(1, 'rgba(74,42,106,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, this.w*0.9, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, 0, this.w/2, this.h/2.4, 0, 0, Math.PI*2); ctx.fill();
      // tentáculos ondulantes
      ctx.strokeStyle = sq?'#fff':'#6a4a8a'; ctx.lineWidth = 5; ctx.lineCap='round';
      for (let i=0;i<5;i++){
        const a = -0.5 + i*0.5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a)*this.w*0.3, Math.sin(a)*this.h*0.2);
        ctx.quadraticCurveTo(
          Math.cos(a)*this.w*0.7 + Math.sin(this.animT*3+i)*6, Math.sin(a)*this.h*0.5 + 8,
          Math.cos(a)*this.w*0.6, this.h*0.45 + Math.sin(this.animT*3+i)*4);
        ctx.stroke();
      }
      // ojos
      ctx.fillStyle = this.phase===2 ? '#ff4ac8' : '#ffd76a';
      for (let i=0;i<3;i++){
        const ex = -8+i*8, ey = -6+Math.sin(this.animT*4+i)*2;
        ctx.beginPath(); ctx.arc(ex, ey, 3, 0, Math.PI*2); ctx.fill();
      }
    }
    else if (this.id === 'legendary_beast'){
      // EL MONSTRUO LEGENDARIO: silueta masiva, cuernos, 3 ojos, grietas de magma
      const breathe = Math.sin(this.animT*1.8)*3;
      // aura
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, this.w);
      g.addColorStop(0, 'rgba(255,42,106,.28)'); g.addColorStop(1, 'rgba(138,24,54,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, this.w, 0, Math.PI*2); ctx.fill();
      // cuerpo masivo
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-this.w/2, this.h/2);
      ctx.quadraticCurveTo(-this.w/2-4, -this.h*0.4+breathe, 0, -this.h/2+breathe);
      ctx.quadraticCurveTo(this.w/2+4, -this.h*0.4+breathe, this.w/2, this.h/2);
      ctx.closePath(); ctx.fill();
      // grietas de magma (más en fase 3)
      ctx.strokeStyle = `rgba(255,90,60,${.5+this.phase*.15})`; ctx.lineWidth = 2;
      for (let i=0;i<3+this.phase*2;i++){
        const gx = -this.w*0.3 + (i*37 % Math.floor(this.w*0.6));
        ctx.beginPath();
        ctx.moveTo(gx, -this.h*0.2); ctx.lineTo(gx+4, 0); ctx.lineTo(gx-2, this.h*0.2);
        ctx.stroke();
      }
      // cuernos
      ctx.fillStyle = sq?'#fff':'#2a0a14';
      ctx.beginPath(); ctx.moveTo(-10, -this.h/2+breathe); ctx.lineTo(-20, -this.h/2-16+breathe); ctx.lineTo(-4, -this.h/2+2+breathe); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -this.h/2+breathe); ctx.lineTo(20, -this.h/2-16+breathe); ctx.lineTo(4, -this.h/2+2+breathe); ctx.closePath(); ctx.fill();
      // tres ojos: dos grandes y uno central que abre en fase 2
      ctx.fillStyle = this.phase===2 ? '#ffdf4a' : '#ff2a6a';
      ctx.beginPath(); ctx.arc(-10, -this.h*0.28+breathe, 5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -this.h*0.28+breathe, 5, 0, Math.PI*2); ctx.fill();
      if (this.phase >= 1){
        ctx.fillStyle = '#ffdf4a';
        ctx.beginPath(); ctx.arc(0, -this.h*0.34+breathe, 3.5+Math.sin(this.animT*6), 0, Math.PI*2); ctx.fill();
      }
      // garras
      ctx.fillStyle = c;
      const claw = Math.sin(this.animT*6)*3;
      ctx.fillRect(-this.w/2+4, this.h/2-8+claw, 6, 8);
      ctx.fillRect(this.w/2-10, this.h/2-8-claw, 6, 8);
      // fase 3: alas de sombra
      if (this.phase === 2){
        ctx.fillStyle = 'rgba(26,10,24,.55)';
        ctx.beginPath(); ctx.moveTo(-this.w/2, -this.h*0.3); ctx.lineTo(-this.w-18, -this.h*0.55+Math.sin(this.animT*5)*6); ctx.lineTo(-this.w/2-6, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(this.w/2, -this.h*0.3); ctx.lineTo(this.w+18, -this.h*0.55-Math.sin(this.animT*5)*6); ctx.lineTo(this.w/2+6, 0); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // nombre flotante sutil sobre el jefe
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.def.name, sx, sy - this.h/2 - 14);
    ctx.textAlign = 'left';
  }
}
