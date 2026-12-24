// ============================================================
// ROTTEN EMPIRE — Fase 3 · entities.js
// Jugador (stamina/hambre/veneno/habilidades), enemigos con IA
// por arquetipo (data-driven), critters acariciables por arquetipo,
// números flotantes y partículas
// ============================================================
import { TILE } from './world.js';
import { clamp } from './utils.js';
import { T, TILE_DEF, ENEMY_DEF, LOOT, itemInfo } from './data.js';
import { CRITTERS } from './critters.js';
import { NPCS } from './historia.js'; // bundle: scope único, ya está en historia.js

// ---------- Colisión AABB entidad-tiles ----------
export function moveCollide(ent, world, dt){
  ent.onGround = false;
  // Eje X
  ent.x += ent.vx * dt;
  let c = collideAxis(ent, world, 'x');
  if (c) { ent.x = c; ent.vx = 0; ent.hitWall = true; } else ent.hitWall = false;
  // Eje Y
  ent.y += ent.vy * dt;
  c = collideAxis(ent, world, 'y');
  if (c !== null) {
    if (ent.vy > 0) ent.onGround = true;
    ent.y = c; ent.vy = 0;
  }
}

function collideAxis(ent, world, axis){
  const hw = ent.w/2, hh = ent.h/2;
  const x0 = Math.floor((ent.x-hw)/TILE), x1 = Math.floor((ent.x+hw-0.01)/TILE);
  const y0 = Math.floor((ent.y-hh)/TILE), y1 = Math.floor((ent.y+hh-0.01)/TILE);
  for (let ty = y0; ty <= y1; ty++){
    for (let tx = x0; tx <= x1; tx++){
      if (!world.solid(tx,ty)) continue;
      if (axis === 'x'){
        if (ent.vx > 0) return tx*TILE - hw;
        if (ent.vx < 0) return (tx+1)*TILE + hw;
      } else {
        if (ent.vy > 0) return ty*TILE - hh;
        if (ent.vy < 0) return (ty+1)*TILE + hh;
      }
    }
  }
  return null;
}

// ---------- Números de daño flotantes ----------
export class FloatTexts {
  constructor(){ this.list = []; }
  add(x, y, text, color='#fff'){
    this.list.push({ x, y, text, color, t: 0, vy: -42 });
  }
  update(dt){
    for (const f of this.list){ f.t += dt; f.y += f.vy*dt; f.vy *= 0.94; }
    this.list = this.list.filter(f => f.t < 0.9);
  }
  draw(ctx, cam){
    for (const f of this.list){
      const a = 1 - f.t/0.9;
      ctx.globalAlpha = a;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, f.x-cam.x+1, f.y-cam.y+1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x-cam.x, f.y-cam.y);
      ctx.globalAlpha = 1;
    }
  }
}

// ============================================================
// JUGADOR
// ============================================================
export class Player {
  constructor(x,y){
    this.x=x; this.y=y; this.vx=0; this.vy=0;
    this.w=14; this.h=26;
    this.face=1; this.onGround=false; this.hitWall=false;
    this.maxhp=100; this.hp=100;
    this.maxstam=100; this.stam=100;     // stamina: dash (y sprint futuro)
    this.hunger=100;                      // saciedad (opcional)
    this.inv=0;                 // i-frames
    this.coyote=0; this.jumpBuf=0;
    this.usedDouble=false;
    this.dashT=0; this.dashCd=0;
    this.attackCd=0; this.mineT=0;
    this.walkAnim=0; this.hurtT=0;
    this.dead=false;
    this.coins=0;
    this.fallStartY=null;       // daño por caída
    this.combatT=0;             // tiempo desde el último combate (regen)
    this.poisonT=0; this.poisonSrc=0;
    this.shieldCd=0;            // escudo temporal (Nv 15)
    this.ironWillUsed=false;    // voluntad de hierro (Nv 20)
    this.regenT=0;             // regeneración (Nv 30)
    this.eatCd=0;
    this.def=0; this.dmgBonus=0; this.speedBonus=0;
    this.power = {};            // habilidades activas
    this.petT=0;
  }

  // Aplicar stats de nivel + puntos de habilidad + equipo
  applyStats(level, skillPts, equippedArmor, heartAmulet){
    const base = { maxhp: 100 + Math.floor((level-1)*3) };
    base.maxhp += (skillPts?.vitalidad||0) * 5;                   // +5 hp por punto de vitalidad
    if (heartAmulet) base.maxhp += 20;
    this.maxhp = base.maxhp;
    this.dmgBonus = Math.floor((level-1)*0.6) + (skillPts?.fuerza||0) * 2;   // +2 dmg por fuerza
    this.def = Math.floor((level-1)*0.25) + (equippedArmor?.def || 0);
    this.speedBonus = Math.min(30, Math.floor((level-1)*0.4)) + (skillPts?.agilidad||0);
    if (this.hp > this.maxhp) this.hp = this.maxhp;
  }

  update(dt, input, world, game){
    if (this.inv > 0) this.inv -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.eatCd > 0) this.eatCd -= dt;
    if (this.shieldCd > 0) this.shieldCd -= dt;
    if (this.combatT < 10) this.combatT += dt;
    this.stam = Math.min(this.maxstam, this.stam + 22*dt); // regen de stamina

    // F4.5/F6.2: ¿estás en agua? (charcas/cascadas/AGUA VIVA) — nadar estilo Terraria
    const feetTile = world.get(Math.floor(this.x/16), Math.floor((this.y+this.h/2-2)/16));
    const headTile = world.get(Math.floor(this.x/16), Math.floor((this.y-this.h/2)/16));
    this.inWater = !!(TILE_DEF[feetTile]?.swim);
    this.submerged = this.inWater && !!TILE_DEF[headTile]?.swim;   // cabeza bajo el agua
    if (this.inWater){
      this.vy = Math.min(this.vy, 40);          // el agua frena la caída
      this.vy += 26*dt;                         // flotabilidad: hundir lento
      this.vx *= 0.94;                          // y también el paso
      if (input.jump) this.vy = -72;            // nadar hacia arriba
      if (input.down) this.vy = 66;             // sumergirse
      this.stam = Math.min(this.maxstam, this.stam - 4*dt); // nadar cansa un poco
      // burbujas al nadar (F6.2)
      if (Math.random() < dt*6 && game?.particles){
        game.particles.burst(this.x + (Math.random()*8-4), this.y - this.h/2, 1, '#bfe6ff', 26);
      }
    }

    const accel = 900, maxSpd = 145 + this.speedBonus, frict = 1700;

    // --- Dash (Nv 10, consume stamina) ---
    if (this.power.dash && input.dash && this.dashCd <= 0 && this.dashT <= 0 && this.stam >= 25){
      this.dashT = 0.16; this.dashCd = 0.9; this.stam -= 25;
      this.vx = this.face * 420;
      game.sfx('dash'); game.particles.burst(this.x, this.y+8, 8, '#cfe8ff', 60);
    }
    if (this.dashT > 0){ this.dashT -= dt; this.vy = 0; }

    // --- Movimiento horizontal ---
    if (this.dashT <= 0){
      if (input.left)  { this.vx -= accel*dt; this.face=-1; }
      if (input.right) { this.vx += accel*dt; this.face=1;  }
      if (!input.left && !input.right){
        const f = frict*dt;
        this.vx = Math.abs(this.vx) < f ? 0 : this.vx - Math.sign(this.vx)*f;
      }
      this.vx = clamp(this.vx, -maxSpd, maxSpd);
    }

    // --- Coyote time + buffer de salto ---
    if (this.onGround) { this.coyote = 0.1; this.usedDouble = false; }
    else this.coyote -= dt;
    if (input.jumpPressed) this.jumpBuf = 0.12; else this.jumpBuf -= dt;

    if (this.jumpBuf > 0 && this.dashT <= 0){
      if (this.coyote > 0){
        this.vy = -335; this.coyote = 0; this.jumpBuf = 0;
        game.sfx('jump'); game.particles.burst(this.x, this.y+this.h/2, 5, '#b0a080', 40);
      } else if (this.power.doubleJump && !this.usedDouble){
        this.vy = -300; this.usedDouble = true; this.jumpBuf = 0;
        game.sfx('jump'); game.particles.burst(this.x, this.y+this.h/2, 8, '#cfe8ff', 70);
      }
    }
    if (!input.jump && this.vy < -120) this.vy *= 0.86;

    // --- Gravedad + registro de caída ---
    if (this.dashT <= 0){
      if (this.vy > 0 && this.fallStartY === null) this.fallStartY = this.y;
      this.vy += 830 * dt;
      this.vy = Math.min(this.vy, 560);
    }

    // --- Peligros de tiles (lava, cactus) ---
    const ptx = Math.floor(this.x/TILE), pty = Math.floor(this.y/TILE);
    for (const [dx,dy] of [[0,0],[0,1],[1,0],[-1,0]]){ // cuerpo y alrededores
      const td = TILE_DEF[world.get(ptx+dx, pty+dy)];
      if (td && td.hazard){
        this.damage(td.hazard, game, this.x + (dx||0.5), this.y, td.dmgType || 'fire');
      }
    }

    const wasGround = this.onGround;
    const prevY = this.y;
    moveCollide(this, world, dt);
    // aterrizaje: daño por caída si supera ~6 tiles
    if (!wasGround && this.onGround && this.fallStartY !== null){
      const fallPx = prevY - this.fallStartY;
      game.sfx('land');
      game.particles.burst(this.x, this.y+this.h/2, 6, '#b0a080', 50);
      if (fallPx > TILE*6){
        const dmg = Math.floor((fallPx - TILE*6) * 0.35);
        if (dmg > 0) this.damage(dmg, game, this.x, this.y+10, 'fall', true); // sin knockback
      }
      this.fallStartY = null;
    }
    if (this.y > (world.h+6)*TILE) this.damage(9999, game, this.x, this.y, 'fall');

    // --- Veneno (dot) ---
    if (this.poisonT > 0){
      this.poisonT -= dt;
      this.poisonSrc += dt;
      if (this.poisonSrc >= 1.2){ // tick cada 1.2s
        this.poisonSrc = 0;
        this.hp = Math.max(0, this.hp - 3);
        game.floatTexts.add(this.x, this.y-14, '-3', '#8ad04a');
        game.particles.burst(this.x, this.y, 3, '#8ad04a', 40);
        game.updateHearts();
        if (this.hp <= 0 && !this.dead) game.onPlayerDeath();
      }
    }

    // --- Hambre opcional ---
    if (game.options.hunger){
      this.hunger = Math.max(0, this.hunger - dt * 0.14); // ~12 min de 100 a 0
      if (this.hunger <= 0){
        this.regenT += dt;
        if (this.regenT > 4){ this.regenT = 0; this.hp = Math.max(1, this.hp - 2); game.updateHearts(); }
      }
    }

    // --- Regeneración fuera de combate ---
    if (this.combatT > 6 && this.hp < this.maxhp){
      this._regenAcc = (this._regenAcc || 0) + dt;
      if (this._regenAcc >= 2.5){
        this._regenAcc = 0;
        const rate = this.power.regen ? 3 : 2; // Nv 30 regenera más rápido
        this.hp = Math.min(this.maxhp, this.hp + rate);
        game.updateHearts();
      }
    }
    // regeneración pasiva Nv 30 (siempre activa fuera de combate)
    if (this.power.regen && this.combatT > 3 && this.hp < this.maxhp){
      this._passiveRegen = (this._passiveRegen||0) + dt;
      if (this._passiveRegen >= 3){ this._passiveRegen = 0; this.hp = Math.min(this.maxhp, this.hp+1); game.updateHearts(); }
    }

    this.walkAnim += Math.abs(this.vx)*dt*0.11;
  }

  // n = cantidad, fromX/fromY = origen del golpe, type = físico/fuego/veneno/caída
  damage(n, game, fromX, fromY, type='phys', noKb=false){
    if (this.inv > 0 || this.dead) return;
    // escudo temporal (Nv 15): absorbe el golpe y entra en recarga
    if (this.power.shield && this.shieldCd <= 0){
      this.shieldCd = 12;
      game.sfx('ui');
      game.floatTexts.add(this.x, this.y-18, '¡Bloqueado!', '#7ac0ff');
      game.particles.burst(this.x, this.y, 10, '#7ac0ff', 80);
      this.combatT = 0;
      return;
    }
    let dmg = Math.max(1, n - this.def);
    if (type === 'fire') dmg = Math.max(1, Math.floor(dmg * 1.25)); // el fuego atraviesa algo de la armadura
    this.hp -= dmg;
    this.combatT = 0;
    this.hurtT = 0.25; this.inv = 0.8;
    // voluntad de hierro (Nv 20): sobrevivir un golpe letal
    if (this.hp <= 0 && this.power.ironWill && !this.ironWillUsed){
      this.ironWillUsed = true;
      this.hp = 1;
      game.floatTexts.add(this.x, this.y-20, '¡Voluntad de hierro!', '#ffe98a');
      game.particles.burst(this.x, this.y, 14, '#ffe98a', 100);
    }
    if (!noKb){
      const dir = Math.sign(this.x - (fromX ?? this.x)) || 1;
      this.vx = dir * 170; this.vy = -160;
    }
    game.sfx('hurt');
    game.floatTexts.add(this.x, this.y-14, '-'+dmg, type==='fire'?'#ff9a3a':type==='poison'?'#8ad04a':'#ff6a5a');
    game.particles.burst(this.x, this.y, 10, type==='fire'?'#ff9a3a':'#e05a3a', 90);
    game.updateHearts();
    if (this.hp <= 0){
      this.hp = 0; this.dead = true;
      // F6.3: en co-op, la muerte del P2 NO termina la partida (respawnea)
      if (this.coop){ game.floatTexts?.add?.(this.x, this.y-20, '💀 P2', '#c8a8ff'); }
      else game.onPlayerDeath();
    }
  }

  heal(n, game){
    this.hp = clamp(this.hp + n, 0, this.maxhp);
    game.updateHearts();
  }
  eat(foodInfo, game){
    this.heal(foodInfo.heal, game);
    if (game.options.hunger) this.hunger = clamp(this.hunger + 35, 0, 100);
  }

  draw(ctx, cam, game){
    const x = this.x - cam.x, y = this.y - cam.y;
    if (this.inv > 0 && Math.floor(this.inv*12)%2===0) return; // parpadeo i-frames
    ctx.save();
    ctx.translate(x, y);
    const f = this.face;
    ctx.fillStyle='rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(0, this.h/2+2, 9, 3, 0, 0, Math.PI*2); ctx.fill();

    const bob = this.onGround && Math.abs(this.vx)>10 ? Math.sin(this.walkAnim*6)*2 : 0;
    const air = !this.onGround;
    // Piernas
    ctx.fillStyle='#3a2c1c';
    const lg = air?3: Math.sin(this.walkAnim*6)*4;
    ctx.fillRect(-5, 8+bob, 4, 6 - Math.abs(lg)*0.3 + (air?2:0));
    ctx.fillRect( 1, 8-bob, 4, 6 + (air?2:0));
    // Túnica (príncipe desterrado) — más lujosa con armadura equipada
    const hasArmor = game?.equippedArmor;
    ctx.fillStyle = this.hurtT>0 ? '#e05a3a' : (hasArmor ? hasArmor.color : '#5a4a7a');
    ctx.fillRect(-7, -4+bob*0.5, 14, 13);
    ctx.fillStyle = hasArmor ? '#4a4a5a' : '#4a3c68';
    ctx.fillRect(-7, 4+bob*0.5, 14, 3);
    // Cabeza
    ctx.fillStyle='#e8c8a8';
    ctx.fillRect(-5, -13+bob*0.5, 10, 9);
    // Pelo — F6: el mechón ondea con el viento
    const wv = game ? game.renderer.wind() : 0;
    const hairSway = Math.sin((game?.time||0)*2.2) * (0.5 + Math.abs(wv)*2.5) * (wv>=0?1:-1)
                   + wv * 2.2;
    ctx.fillStyle='#3a2c1c';
    ctx.fillRect(-5, -14+bob*0.5, 10, 4);
    ctx.fillRect((f>0?-6:3)+hairSway, -13+bob*0.5, 3, 6);
    ctx.fillRect((f>0?-4:4)+hairSway*1.4, -12+bob*0.5, 2, 4);
    // Ojos
    ctx.fillStyle='#1a1a1a';
    ctx.fillRect(f>0?1:-3, -9+bob*0.5, 2, 2);
    // Corona pequeña
    ctx.fillStyle='#e8b23a';
    ctx.fillRect(-4, -16+bob*0.5, 8, 2);
    ctx.fillRect(-4, -18+bob*0.5, 2, 2); ctx.fillRect(2, -18+bob*0.5, 2, 2);
    // Herramienta/arma en mano — F6: animación de golpe según lo equipado
    const sel = game?.inv ? game.inv.items[game.selSlot] : null;
    if (sel && this.attackCd > 0.05){
      const info = itemInfo(sel.key);
      // attackCd va 0.35→0.05: el swing barre de arriba-abajo en el primer 40%
      const swing = clamp((0.35 - this.attackCd) / 0.30, 0, 1);   // 0→1
      const isSword = info && info.cat==='tool' && info.kb && !info.ranged && !info.speed;
      ctx.save();
      ctx.translate(f*6, -3+bob*0.5);
      if (isSword){
        // --- Espada: arco de slash con hoja ---
        const ang0 = -2.2, ang1 = 0.9;              // barrido (rad, mirando a f>0)
        const ang = ang0 + (ang1-ang0)*swing;
        ctx.rotate(f * ang);
        // hoja (largo y color según tier)
        const tierCol = { wood_sword:'#a8824a', stone_sword:'#9a9aa2', iron_sword:'#c8c8d4',
                          steel_sword:'#dce4f0', kingslayer:'#ffd76a' }[sel.key.split(':')[1]] || '#c0c0c8';
        ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(f*3,0); ctx.stroke();   // mango
        ctx.strokeStyle = tierCol; ctx.lineWidth = 2.5; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(f*3,0); ctx.lineTo(f*15,0); ctx.stroke(); // hoja
        ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(f*4,-3); ctx.lineTo(f*4,3); ctx.stroke(); // guarda
        // estela del slash (arco que se desvanece)
        if (swing < 0.85){
          ctx.strokeStyle = `rgba(255,255,255,${(0.55*(1-swing/0.85)).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 14, f>0?ang0:-ang1, f>0?ang:-ang, f<0);
          ctx.stroke();
        }
      } else {
        // --- Pico/puños: palito girando (comportamiento anterior) ---
        ctx.rotate(f * (this.attackCd*10));
        ctx.strokeStyle='#8a6a3a'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(f*7,-5); ctx.stroke();
        ctx.fillStyle='#b8b8c0';
        if (info && info.cat==='tool') { ctx.beginPath(); ctx.arc(f*7,-6,3,0,Math.PI*2); ctx.fill(); }
      }
      ctx.restore();
    }
    // Escudo activo (Nv 15)
    if (this.power.shield && this.shieldCd <= 0){
      ctx.strokeStyle='rgba(120,200,255,.45)'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(0, -2, 16, 0, Math.PI*2); ctx.stroke();
    }
    // aura de veneno
    if (this.poisonT > 0){
      ctx.fillStyle='rgba(138,208,74,.25)';
      ctx.beginPath(); ctx.arc(0,-2, 14, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }
}

// ============================================================
// ENEMIGO — IA: patrol | runner | jumper | tank | ranged | flyer
// ============================================================
export class Enemy {
  constructor(type, x, y){
    const d = ENEMY_DEF[type];
    this.type=type; this.def=d;
    this.x=x; this.y=y; this.vx=0; this.vy=0;
    this.w=d.w; this.h=d.h;
    this.hp=d.hp; this.maxhp=d.hp;
    this.dir = Math.random()<.5?-1:1;
    this.state='patrol';
    this.hurtT=0; this.onGround=false; this.hitWall=false;
    this.jumpCd = 0; this.animT = Math.random()*10;
    this.shootCd = 1 + Math.random();
    this.xp = d.xp; this.coins = d.coins;
    this.knockMul = d.knockMul ?? 1;
  }

  update(dt, world, game){
    this.animT += dt;
    if (this.hurtT>0) this.hurtT -= dt;
    if (this.shootCd>0) this.shootCd -= dt;
    const p = game.player;
    const dd = Math.hypot(p.x-this.x, p.y-this.y);
    const ai = this.def.ai;

    if (ai === 'flyer'){
      if (dd < this.def.aggro && !p.dead){
        const ang = Math.atan2(p.y-this.y, p.x-this.x);
        this.vx = Math.cos(ang)*this.def.speed;
        this.vy = Math.sin(ang)*this.def.speed*0.7;
        this.state='chase';
      } else {
        this.state='patrol';
        this.vx = Math.sin(this.animT*1.2)*this.def.speed*0.7;
        this.vy = Math.sin(this.animT*2.6)*30;
      }
      this.x += this.vx*dt; this.y += this.vy*dt;
      if (world.solid(Math.floor(this.x/TILE), Math.floor(this.y/TILE))){ this.x -= this.vx*dt; this.y -= this.vy*dt; this.vx*=-1; this.vy*=-1; }
      this.x = clamp(this.x, TILE, (world.w-1)*TILE);
    }
    else if (ai === 'ranged'){
      // bandido: mantiene distancia y dispara piedras
      if (dd < this.def.aggro && !p.dead){
        this.state='chase';
        this.dir = Math.sign(p.x-this.x)||1;
        if (dd > this.def.range*0.7){
          this.vx = this.dir*this.def.speed*0.6; // acercarse
        } else if (dd < this.def.range*0.35){
          this.vx = -this.dir*this.def.speed*0.8; // alejarse
        } else this.vx = 0;
        if (this.shootCd <= 0 && dd < this.def.range){
          this.shootCd = this.def.shootCd;
          const ang = Math.atan2(p.y-this.y-6, p.x-this.x);
          game.spawnEnemyShot(this.x, this.y-4, Math.cos(ang)*220, Math.sin(ang)*220, this.def.dmg, this.type);
          game.sfx('shot');
        }
      } else {
        this.state='patrol';
        this.vx = this.dir*this.def.speed*0.5;
        if (this.hitWall) this.dir*=-1;
      }
      this.vy += 830*dt; this.vy = Math.min(this.vy,560);
      moveCollide(this, world, dt);
    }
    else if (ai === 'runner'){
      // lobo/escorpión: carrera rápida hacia el jugador
      if (dd < this.def.aggro && !p.dead){
        this.state='chase';
        this.dir = Math.sign(p.x-this.x)||1;
        this.vx = this.dir*this.def.speed;
        // saltar obstáculos de 1 tile
        if (this.onGround && this.hitWall) this.vy = -260;
      } else {
        this.state='patrol';
        this.vx = this.dir*this.def.speed*0.4;
        if (this.hitWall || (this.onGround && world.solid(Math.floor((this.x+this.dir*14)/TILE), Math.floor(this.y/TILE)))) this.dir*=-1;
      }
      this.vy += 830*dt; this.vy = Math.min(this.vy,560);
      moveCollide(this, world, dt);
    }
    else if (ai === 'jumper'){
      // araña: saltos rápidos hacia el jugador
      if (this.jumpCd>0) this.jumpCd -= dt;
      if (dd < this.def.aggro && !p.dead){
        this.state='chase';
        this.dir = Math.sign(p.x-this.x)||1;
        if (this.onGround && this.jumpCd<=0){
          this.vy = -280; this.vx = this.dir*this.def.speed*1.6;
          this.jumpCd = 0.5 + Math.random()*0.4;
        }
      } else {
        this.state='patrol';
        if (this.onGround && this.jumpCd<=0){
          this.vy=-180; this.vx=this.dir*this.def.speed;
          this.jumpCd = 0.8+Math.random();
          if (Math.random()<.4) this.dir*=-1;
        }
        if (this.hitWall) this.dir*=-1;
      }
      this.vy += 830*dt; this.vy = Math.min(this.vy,560);
      moveCollide(this, world, dt);
    }
    else if (ai === 'tank'){
      // golem/momia: lento, mucho knockback resistente
      if (dd < this.def.aggro && !p.dead){
        this.state='chase';
        this.dir = Math.sign(p.x-this.x)||1;
        this.vx = this.dir*this.def.speed;
      } else {
        this.state='patrol';
        this.vx = this.dir*this.def.speed*0.5;
        if (this.hitWall) this.dir*=-1;
      }
      this.vy += 830*dt; this.vy = Math.min(this.vy,560);
      moveCollide(this, world, dt);
    }
    else { // patrol (slime)
      if (this.jumpCd>0) this.jumpCd -= dt;
      if (dd < this.def.aggro && !p.dead){
        this.state='chase';
        this.dir = Math.sign(p.x-this.x)||1;
        if (this.onGround && this.jumpCd<=0){
          this.vy = -230; this.vx = this.dir*this.def.speed*2.4;
          this.jumpCd = 0.8 + Math.random()*0.5;
        }
        else if (this.onGround) this.vx = this.dir*this.def.speed;
      } else {
        this.state='patrol';
        this.vx = this.dir*this.def.speed*0.6;
        if (this.hitWall || this.onGround && world.solid(Math.floor((this.x+this.dir*14)/TILE), Math.floor((this.y)/TILE))){
          if (this.onGround){ this.vy=-200; }
          else this.dir *= -1;
        }
      }
      this.vy += 830*dt; this.vy = Math.min(this.vy,560);
      moveCollide(this, world, dt);
    }
    if (this.y > (world.h+6)*TILE) this.hp = 0; // caída al vacío (sin loot)

    // Contacto con jugador
    if (!p.dead && Math.abs(p.x-this.x) < (p.w+this.w)/2 && Math.abs(p.y-this.y) < (p.h+this.h)/2){
      p.damage(this.def.dmg, game, this.x, this.y, this.def.poison ? 'poison' : 'phys');
      if (this.def.poison) p.poisonT = 3.5; // aplica veneno por contacto
    }
    // F6.3: co-op — el Jugador 2 también recibe daño de contacto
    const p2 = game.player2;
    if (p2 && !p2.dead && p2.inv <= 0 &&
        Math.abs(p2.x-this.x) < (p2.w+this.w)/2 && Math.abs(p2.y-this.y) < (p2.h+this.h)/2){
      p2.damage(Math.max(1, this.def.dmg - 2), game, this.x, this.y, this.def.poison ? 'poison' : 'phys');
      if (this.def.poison) p2.poisonT = 3.5;
    }
  }

  hurt(dmg, kb, fromX, game){
    this.hp -= dmg;
    this.hurtT = 0.2;
    this.vx = Math.sign(this.x-fromX)*kb*30*this.knockMul;
    if (this.def.ai !== 'flyer') this.vy = -120*this.knockMul;
    game.sfx('hit');
    game.floatTexts.add(this.x, this.y - this.h/2 - 4, '-'+dmg, '#ffe9b0');
    game.particles.burst(this.x, this.y, 8, this.def.color, 80);
    if (this.hp <= 0) this.die(game);
  }

  die(game){
    this.dead = true;
    game.sfx('kill');
    game.particles.burst(this.x, this.y, 16, this.def.color, 110);
    game.gainXP(this.xp);
    game.questEvent?.('enemy_killed', { id: this.type }); // F4: misiones de caza
    const coins = this.coins[0] + Math.floor(Math.random()*(this.coins[1]-this.coins[0]+1));
    game.spawnCoins(this.x, this.y, coins);
    // loot según tabla
    for (const l of (LOOT[this.type]||[])){
      if (Math.random() < l.p){
        const n = l.n[0] + Math.floor(Math.random()*(l.n[1]-l.n[0]+1));
        if (n > 0) game.spawnDrop(this.x, this.y, l.key, n);
      }
    }
    // F4: fragmentos del pacto — solo en la zona del jefe (Acto IV)
    if (game.biome === 'zona_jefe'){
      if (Math.random() < 0.12) game.spawnDrop(this.x, this.y, 'mat:esquirla_legendaria', 1);
      else if (Math.random() < 0.10) game.spawnDrop(this.x, this.y, 'mat:esquirla_runa', 1);
    }
  }

  draw(ctx, cam, game){
    const x = this.x-cam.x, y = this.y-cam.y;
    ctx.save(); ctx.translate(x,y);
    const sq = this.hurtT>0;
    const chase = this.state==='chase';
    const t = this.type;
    if (t==='slime'){
      const wob = Math.sin(this.animT*6)*0.12 + (this.onGround?0:0.18);
      const w = this.w*(1+wob), h = this.h*(1-wob*0.6);
      ctx.fillStyle = sq?'#fff':this.def.color;
      ctx.beginPath();
      ctx.moveTo(-w/2, h/2);
      ctx.quadraticCurveTo(-w/2, -h*0.9, 0, -h/2);
      ctx.quadraticCurveTo(w/2, -h*0.9, w/2, h/2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.ellipse(-w*0.2,-h*0.25, w*0.14,h*0.12, -.4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='#1a1a1a';
      const ed = chase ? (Math.sign((game?.player?.x ?? this.x) - this.x)||this.dir) : this.dir;
      ctx.fillRect(-4+ed*2, -h*0.3, 3, 3); ctx.fillRect(3+ed*2, -h*0.3, 3, 3);
    }
    else if (t==='walker'){   // F4.5: caminante hueco — no-muerto nocturno
      const sway = Math.sin(this.animT*3)*2;
      ctx.fillStyle = sq?'#fff':this.def.color;
      // cuerpo alargado demacrado
      ctx.beginPath();
      ctx.moveTo(-this.w/2, this.h/2);
      ctx.quadraticCurveTo(-this.w/2+sway*0.3, -this.h*0.4, sway, -this.h/2);
      ctx.quadraticCurveTo(this.w/2-sway*0.3, -this.h*0.4, this.w/2, this.h/2);
      ctx.closePath(); ctx.fill();
      // brazos colgantes
      ctx.strokeStyle = sq?'#fff':'#4a545f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-this.w/2+2, -2); ctx.lineTo(-this.w/2-2+sway, this.h/2+3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(this.w/2-2, -2); ctx.lineTo(this.w/2+2-sway, this.h/2+3); ctx.stroke();
      // cabeza hueca con cuencas brillantes
      ctx.fillStyle = sq?'#fff':'#3a424e';
      ctx.beginPath(); ctx.arc(0, -this.h/2+4, 5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = chase ? '#e0483a' : '#8ad0ff';
      ctx.fillRect(-3, -this.h/2+3, 2, 2); ctx.fillRect(1, -this.h/2+3, 2, 2);
      // piernas
      const leg = Math.sin(this.animT*5)*3;
      ctx.strokeStyle = sq?'#fff':this.def.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-2, this.h/2-2); ctx.lineTo(-3+leg, this.h/2+4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, this.h/2-2); ctx.lineTo(3-leg, this.h/2+4); ctx.stroke();
    }
    else if (t==='wisp'){     // F4.5: lamento — espíritu flotante nocturno
      const float = Math.sin(this.animT*2.2)*3;
      // halo espectral
      const glow = ctx.createRadialGradient(0, float, 2, 0, float, 16);
      glow.addColorStop(0, sq ? 'rgba(255,255,255,.9)' : 'rgba(154,208,232,.5)');
      glow.addColorStop(1, 'rgba(154,208,232,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, float, 16, 0, Math.PI*2); ctx.fill();
      // núcleo
      ctx.fillStyle = sq?'#fff':'rgba(210,240,255,.92)';
      ctx.beginPath(); ctx.arc(0, float, 5, 0, Math.PI*2); ctx.fill();
      // jirones de espectro
      ctx.fillStyle = sq?'#fff':'rgba(154,208,232,.55)';
      const rag = Math.sin(this.animT*4)*3;
      ctx.beginPath();
      ctx.moveTo(-6, float+2);
      ctx.quadraticCurveTo(-3+rag, float+10, -5, float+14);
      ctx.quadraticCurveTo(0+rag, float+9, 6, float+13);
      ctx.quadraticCurveTo(4-rag, float+8, 6, float+2);
      ctx.closePath(); ctx.fill();
      // ojos vacíos
      ctx.fillStyle = chase ? '#e0483a' : '#1a2233';
      ctx.fillRect(-3, float-2, 2, 2); ctx.fillRect(1, float-2, 2, 2);
    }
    else if (t==='bat' || t==='vulture'){
      const flap = Math.sin(this.animT*16)*10;
      ctx.fillStyle = sq?'#fff':this.def.color;
      const wing = t==='vulture' ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.quadraticCurveTo(-14*wing, -4-flap, -20*wing, 2-flap*0.5);
      ctx.quadraticCurveTo(-12*wing, 6, 0, 5); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.quadraticCurveTo(14*wing, -4-flap, 20*wing, 2-flap*0.5);
      ctx.quadraticCurveTo(12*wing, 6, 0, 5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0,0, 6,7, 0, 0, Math.PI*2); ctx.fill();
      if (t==='bat'){
        ctx.fillStyle='#ffd76a';
        ctx.fillRect(-3,-2,2,2); ctx.fillRect(1,-2,2,2);
      } else {
        ctx.fillStyle='#e8a030'; // pico buitre
        ctx.beginPath(); ctx.moveTo(5,0); ctx.lineTo(9,2); ctx.lineTo(5,3); ctx.closePath(); ctx.fill();
        ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(2,-2, 1.6, 0, Math.PI*2); ctx.fill();
      }
    }
    else if (t==='wolf'){
      const run = Math.sin(this.animT*14)*3;
      ctx.fillStyle = sq?'#fff':this.def.color;
      ctx.beginPath(); ctx.ellipse(0, 0, this.w/2, this.h/2+2, 0, 0, Math.PI*2); ctx.fill(); // cuerpo
      const hx = this.dir*this.w/2;
      ctx.beginPath(); ctx.ellipse(hx, -3, 7, 6, 0, 0, Math.PI*2); ctx.fill(); // cabeza
      ctx.beginPath(); // orejas
      ctx.moveTo(hx-5,-8); ctx.lineTo(hx-2,-14); ctx.lineTo(hx+1,-8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx+2,-8); ctx.lineTo(hx+5,-13); ctx.lineTo(hx+7,-7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = chase ? '#e0483a' : '#1a1a1a'; // ojos rojos al perseguir
      ctx.fillRect(hx+this.dir*3, -4, 2, 2);
      ctx.fillStyle='#e8e8e8'; // colmillos
      ctx.fillRect(hx+this.dir*6, 1, 2, 3);
      ctx.fillStyle='#5a5a62'; // patas
      ctx.fillRect(-9+run, 8, 3, 4); ctx.fillRect(5-run, 8, 3, 4);
    }
    else if (t==='bandit'){
      const c = sq?'#fff':this.def.color;
      ctx.fillStyle=c;
      ctx.fillRect(-7, -6, 14, 15);   // torso
      ctx.fillRect(-5, -14, 10, 9);   // cabeza
      ctx.fillStyle='#2a2a30';       // capucha
      ctx.fillRect(-6, -15, 12, 5);
      ctx.fillRect(-6, -12, 2, 7); ctx.fillRect(4, -12, 2, 7);
      ctx.fillStyle= chase?'#e0483a':'#1a1a1a';
      ctx.fillRect(this.dir*2-1, -10, 2, 2);
      // tirachinas
      ctx.strokeStyle='#8a6a3a'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(this.dir*9, -2, 4, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle='#3a2c1c';
      const lg2 = Math.sin(this.animT*10)*2;
      ctx.fillRect(-5, 9+lg2, 3, 5); ctx.fillRect(2, 9-lg2, 3, 5);
    }
    else if (t==='spider'){
      ctx.fillStyle = sq?'#fff':this.def.color;
      ctx.beginPath(); ctx.ellipse(0, 2, this.w/2, this.h/2, 0, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(this.dir*6, -1, 4, 3.5, 0, 0, Math.PI*2); ctx.fill();
      // patas
      ctx.strokeStyle=this.def.color; ctx.lineWidth=1.5;
      const legPhase = this.onGround ? Math.sin(this.animT*16)*3 : 4;
      for (let i=0;i<3;i++){
        const ly = 2 + i*2.5;
        ctx.beginPath(); ctx.moveTo(-4, ly); ctx.lineTo(-11, ly-3+legPhase); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, ly); ctx.lineTo(11, ly-3-legPhase); ctx.stroke();
      }
      ctx.fillStyle= chase?'#e0483a':'#ffd76a';
      ctx.fillRect(this.dir*6-2, -3, 2, 2); ctx.fillRect(this.dir*6+1, -3, 2, 2);
    }
    else if (t==='golem'){
      ctx.fillStyle = sq?'#fff':this.def.color;
      ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);       // cuerpo rocoso
      ctx.fillStyle='rgba(0,0,0,.25)';
      ctx.fillRect(-this.w/2+3, -this.h/2+4, 5, 4);
      ctx.fillRect(this.w/2-8, 2, 5, 5);
      ctx.fillStyle='rgba(255,255,255,.12)';
      ctx.fillRect(-this.w/2+8, this.h/2-8, 6, 4);
      // ojos brillantes
      ctx.fillStyle= chase?'#ffb23a':'#7a5a2a';
      ctx.fillRect(-5+this.dir, -4, 3, 3); ctx.fillRect(3+this.dir, -4, 3, 3);
      // brazos de piedra
      ctx.fillStyle=this.def.color;
      const arm = Math.sin(this.animT*3)*1.5;
      ctx.fillRect(-this.w/2-4, -4+arm, 4, 10);
      ctx.fillRect(this.w/2, -4-arm, 4, 10);
    }
    else if (t==='scorpion'){
      ctx.fillStyle = sq?'#fff':this.def.color;
      ctx.beginPath(); ctx.ellipse(0, 2, this.w/2, 5, 0, 0, Math.PI*2); ctx.fill(); // cuerpo
      // cola con pincho
      ctx.strokeStyle=this.def.color; ctx.lineWidth=2.5;
      const tailW = Math.sin(this.animT*6)*2;
      ctx.beginPath();
      ctx.moveTo(-this.dir*this.w/2, 0);
      ctx.quadraticCurveTo(-this.dir*(this.w/2+8), -6+tailW, -this.dir*(this.w/2+6), -12+tailW);
      ctx.stroke();
      ctx.fillStyle='#6a4a1a';
      ctx.beginPath(); ctx.arc(-this.dir*(this.w/2+6), -12+tailW, 2.5, 0, Math.PI*2); ctx.fill();
      // pinzas
      ctx.fillStyle=this.def.color;
      ctx.beginPath(); ctx.ellipse(this.dir*this.w/2+this.dir*3, 2, 4, 2.5, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle= chase?'#e0483a':'#1a1a1a';
      ctx.fillRect(this.dir*5-1, -1, 2, 2);
      // patitas
      const lp = Math.sin(this.animT*18)*2;
      ctx.strokeStyle=this.def.color; ctx.lineWidth=1.2;
      for (let i=-1;i<=1;i++){
        ctx.beginPath(); ctx.moveTo(i*5, 4); ctx.lineTo(i*5-3, 8+((i+2)%2)*lp); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i*5, 4); ctx.lineTo(i*5+3, 8+((i+1)%2)*lp); ctx.stroke();
      }
    }
    else if (t==='mummy'){
      const c = sq?'#fff':this.def.color;
      // vendas
      ctx.fillStyle=c;
      ctx.fillRect(-8, -14, 16, 27);
      ctx.fillStyle='rgba(120,100,70,.5)';
      for (let i=0;i<5;i++) ctx.fillRect(-8, -12+i*5.5, 16, 1.5);
      ctx.fillStyle=c;
      // corona faraónica (fue realeza)
      ctx.fillStyle='#c9a227';
      ctx.fillRect(-6, -18, 12, 3);
      ctx.fillStyle= chase?'#e0483a':'#2a2a30';
      ctx.fillRect(this.dir*3-2, -10, 2, 2); ctx.fillRect(this.dir*3+2, -10, 2, 2);
      // brazos extendidos
      ctx.fillStyle=c;
      const reach = chase ? Math.sin(this.animT*4)*2+4 : 0;
      ctx.fillRect(this.dir>0? 7 : -12-reach, -6, 5+reach, 4);
    }
    else {
      // ---- F3: dibujo genérico por arquetipo de IA ----
      const c = sq?'#fff':this.def.color;
      const hw = this.w/2, hh = this.h/2;
      if (this.def.ai==='flyer'){
        // águila / halcón: ave rapaz grande
        const flap = Math.sin(this.animT*15)*9;
        ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(0,0, hw*0.5, hh*0.5, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0,-2); ctx.quadraticCurveTo(-hw*0.8, -4-flap, -hw*1.4, -1-flap);
        ctx.quadraticCurveTo(-hw*0.5, 4, 0, 3); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0,-2); ctx.quadraticCurveTo(hw*0.8, -4-flap, hw*1.4, -1-flap);
        ctx.quadraticCurveTo(hw*0.5, 4, 0, 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle= chase?'#e0483a':'#e8b23a';
        ctx.beginPath(); ctx.moveTo(this.dir*hw*0.5, 0); ctx.lineTo(this.dir*(hw*0.5+4), 2); ctx.lineTo(this.dir*hw*0.5, 3); ctx.closePath(); ctx.fill();
      }
      else if (this.def.ai==='tank'){
        // bruto: cuerpo ancho + cabeza pequeña + ojos brillantes
        ctx.fillStyle=c;
        ctx.fillRect(-hw, -hh, this.w, this.h);
        ctx.fillStyle='rgba(0,0,0,.22)';
        ctx.fillRect(-hw+2, -hh+3, 4, 5); ctx.fillRect(hw-7, 2, 5, 5);
        ctx.fillStyle='rgba(255,255,255,.12)';
        ctx.fillRect(-hw+6, hh-7, 6, 4);
        ctx.fillStyle= chase?'#e0483a':'#3a3a44';
        ctx.fillRect(-4+this.dir, -hh+4, 3, 3); ctx.fillRect(2+this.dir, -hh+4, 3, 3);
        // brazos gruesos
        ctx.fillStyle=c;
        const arm = Math.sin(this.animT*3)*2;
        ctx.fillRect(-hw-3, -3+arm, 4, hh); ctx.fillRect(hw-1, -3-arm, 4, hh);
        // yelmo/casco si es humanoide de guardia
        if (['royal_guard','fallen_knight','big_thug'].includes(this.type)){
          ctx.fillStyle='#4a4a5c'; ctx.fillRect(-hw, -hh-2, this.w, 4);
          ctx.fillStyle='#e8b23a'; ctx.fillRect(-hw+2, -hh+1, 3, 2); ctx.fillRect(hw-5, -hh+1, 3, 2);
        }
      }
      else if (this.def.ai==='ranged'){
        // lanzador humanoid: túnica + capucha + orbe de maná/proyectil
        ctx.fillStyle=c;
        ctx.fillRect(-7, -hh, 14, this.h-2);
        ctx.fillRect(-5, -hh-5, 10, 7);
        ctx.fillStyle='rgba(0,0,0,.3)';
        ctx.fillRect(-6, -hh-6, 12, 3);
        ctx.fillStyle= chase?'#e0483a':'#1a1a22';
        ctx.fillRect(this.dir*2-2, -hh-2, 2, 2);
        // esfera de ataque en la mano
        const charge = clamp(1 - this.shootCd, 0, 1);
        if (this.shootCd < 0.6){
          ctx.fillStyle= this.type==='court_mage' ? 'rgba(160,100,240,.8)' : 'rgba(230,220,190,.8)';
          ctx.beginPath(); ctx.arc(this.dir*9, -1, 2+charge*2, 0, Math.PI*2); ctx.fill();
        }
        ctx.fillStyle='#3a2c1c';
        const lg2 = Math.sin(this.animT*9)*2;
        ctx.fillRect(-5, hh-4+lg2, 3, 5); ctx.fillRect(2, hh-4-lg2, 3, 5);
      }
      else if (this.def.ai==='jumper' && ['goat','tribe_warrior'].includes(this.type)){
        // cabra / guerrero saltarín
        ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(0, 0, hw, hh*0.9, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(this.dir*hw*0.7, -2, 5, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle='#d8c8a0'; ctx.lineWidth=1.6; // cuernos
        ctx.beginPath(); ctx.moveTo(this.dir*hw*0.5,-6); ctx.quadraticCurveTo(this.dir*(hw*0.3),-12, this.dir*(hw*0.1),-11); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(this.dir*hw*0.9,-5); ctx.quadraticCurveTo(this.dir*hw*1.1,-11, this.dir*hw*0.7,-11); ctx.stroke();
        ctx.fillStyle= chase?'#e0483a':'#1a1a1a';
        ctx.fillRect(this.dir*hw*0.8-1, -3, 2, 2);
      }
      else if (this.type==='snake' || this.type==='water_snake'){
        // serpiente: cuerpo ondulado
        ctx.fillStyle=c;
        const wig = Math.sin(this.animT*8)*2;
        ctx.beginPath();
        ctx.moveTo(-hw, 2);
        ctx.quadraticCurveTo(-hw*0.4, -2+wig, 0, 2);
        ctx.quadraticCurveTo(hw*0.4, 5+wig, hw, 0);
        ctx.lineTo(hw, 4); ctx.quadraticCurveTo(hw*0.4, 8+wig, 0, 6);
        ctx.quadraticCurveTo(-hw*0.4, 2-wig, -hw, 5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.ellipse(this.dir*hw, -1, 4, 3, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle= chase?'#e0483a':'#ffe98a';
        ctx.fillRect(this.dir*hw-1, -2, 2, 2);
      }
      else if (this.type==='crocodile'){
        ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(0, 2, hw, hh*0.8, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(this.dir*hw*0.8, -1, hw*0.4, hh*0.5, 0, 0, Math.PI*2); ctx.fill(); // hocico
        ctx.fillStyle='rgba(0,0,0,.25)';
        for (let i=0;i<4;i++) ctx.fillRect(-hw+3+i*5, -2, 3, 2); // escamas
        ctx.fillStyle= chase?'#e0483a':'#ffe98a';
        ctx.fillRect(this.dir*hw*0.9, -3, 2, 2);
        const leg = Math.sin(this.animT*7)*2;
        ctx.fillStyle=c;
        ctx.fillRect(-hw+2, hh-3+leg, 3, 4); ctx.fillRect(hw-5, hh-3-leg, 3, 4);
      }
      else {
        // runner/cuadrúpedo genérico (lobo helado, jaguar, perro, sombra...)
        const run = Math.sin(this.animT*13)*3;
        ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(0, 0, hw, hh+1, 0, 0, Math.PI*2); ctx.fill();
        const hx = this.dir*hw*0.8;
        ctx.beginPath(); ctx.arc(hx, -3, hh*0.7, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); // orejas
        ctx.moveTo(hx-4,-7); ctx.lineTo(hx-1,-12); ctx.lineTo(hx+2,-7); ctx.closePath(); ctx.fill();
        ctx.fillStyle= chase?'#e0483a':'#e8e8f0';
        ctx.fillRect(hx+this.dir*3, -4, 2, 2);
        ctx.fillStyle=c;
        ctx.fillRect(-hw+2+run, hh-2, 3, 4); ctx.fillRect(hw-5-run, hh-2, 3, 4);
        if (this.type==='jaguar'){ // manchas
          ctx.fillStyle='rgba(0,0,0,.3)';
          ctx.beginPath(); ctx.arc(-4,-2, 2, 0, Math.PI*2); ctx.arc(4,1, 2, 0, Math.PI*2); ctx.fill();
        }
        if (this.type==='shadow' || this.type==='void_lord'){ // aura oscura
          ctx.fillStyle='rgba(58,10,42,.25)';
          ctx.beginPath(); ctx.arc(0,0, hh+6, 0, Math.PI*2); ctx.fill();
        }
      }
    }
    ctx.restore();

    // barra de vida sobre enemigos dañados
    if (this.hp < this.maxhp){
      const bw = Math.max(20, this.w);
      ctx.fillStyle='rgba(0,0,0,.5)';
      ctx.fillRect(x-bw/2, y-this.h/2-8, bw, 3);
      ctx.fillStyle= this.hp > this.maxhp*0.4 ? '#7ac96a' : '#e05a3a';
      ctx.fillRect(x-bw/2, y-this.h/2-8, bw*(this.hp/this.maxhp), 3);
    }
  }
}

// ============================================================
// CRITTER (fauna pasiva tierna, acariciable)
// ============================================================
export class Critter {
  constructor(type, x, y){
    const d = CRITTERS[type];
    this.type=type; this.def=d; this.x=x; this.y=y;
    this.vx=0; this.vy=0; this.w=d.w; this.h=d.h;
    this.dir = Math.random()<.5?-1:1;
    this.animT=Math.random()*10; this.hopCd=Math.random()*2;
    this.onGround=false; this.hitWall=false;
    this.flying = d.kind==='bird';
    this.petted=false; this.petCd=0;
  }
  update(dt, world, game){
    this.animT += dt;
    if (this.hopCd>0) this.hopCd -= dt;
    if (this.petCd>0) this.petCd -= dt;
    const spd = 40;
    if (this.flying){
      const sy = world.surfaceY(this.x/TILE);
      const targetY = sy*TILE - 40 - Math.sin(this.animT*2)*14;
      this.vx = this.dir*spd;
      this.vy = clamp((targetY - this.y)*1.4, -50, 50);
      this.x += this.vx*dt; this.y += this.vy*dt;
      if (world.solid(Math.floor((this.x+this.dir*12)/TILE), Math.floor(this.y/TILE))) this.dir*=-1;
      if (this.x<TILE*2 || this.x>(world.w-2)*TILE) this.dir*=-1;
    } else {
      if (this.onGround && this.hopCd<=0){
        const hopV = this.def.kind==='walker' ? -110 : -170;
        this.vy = hopV;
        this.vx = this.dir * (this.def.kind==='walker' ? spd*0.6 : spd);
        this.hopCd = this.def.kind==='walker' ? 0.4+Math.random()*0.8 : 0.6+Math.random()*1.6;
        if (Math.random()<.3) this.dir*=-1;
      }
      this.vy += 830*dt;
      moveCollide(this, world, dt);
      if (this.hitWall) this.dir*=-1;
      if (this.y > (world.h+6)*TILE) this.dead=true;
    }
    // huir del jugador si se acerca (tiernos pero asustadizos)
    const p = game.player;
    if (!this.flying && Math.hypot(p.x-this.x, p.y-this.y) < 55 && this.petCd<=0){
      this.dir = Math.sign(this.x-p.x)||1;
      if (this.onGround) this.hopCd = Math.min(this.hopCd, 0.08);
    }
  }
  // acariciar: XP según el animalito (una vez por criatura) + corazoncitos
  pet(game){
    if (this.petted || this.petCd>0) return false;
    this.petted = true; this.petCd = 1.5;
    game.sfx('pet');
    game.gainXP(this.def.xp ?? 3);
    game.floatTexts.add(this.x, this.y-16, '♥', '#ff8aa0');
    game.particles.burst(this.x, this.y-6, 6, '#ff8aa0', 40);
    game.toast(`¡${this.def.name} te quiere! ♥ (+${this.def.xp ?? 3} XP)`, 1600);
    return true;
  }
  draw(ctx, cam, game){
    const x=this.x-cam.x, y=this.y-cam.y;
    ctx.save(); ctx.translate(x,y);
    const d = this.def;
    const dir = this.dir;
    const bob = Math.sin(this.animT*8)*1.2;
    // F6: el viento mueve el pelaje — colas y mechones ondean más en ráfagas
    const wv = game ? game.renderer.wind() : 0;
    const fur = Math.sin(this.animT*4) * (0.6 + Math.abs(wv)*2.2) * (wv>=0?1:-1) + wv*1.6;

    // ---- forma base por familia ----
    if (d.cat || d.hump || d.shell || d.waddle || d.chubby){
      // cuadrúpedos medianos: gatos, perros, camellos, tortugas, pingüinos, marmotas
      ctx.fillStyle=d.color;
      if (d.waddle){ // pingüino: cuerpo vertical
        ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle=d.belly||'#f0f0f8';
        ctx.beginPath(); ctx.ellipse(0, 1, 4.5, 7, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.arc(0, -8, 4, 0, Math.PI*2); ctx.fill();   // cabeza
        ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(-1.5,-8.5, 1, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(1.5,-8.5, 1, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#e8a030'; // pico
        ctx.beginPath(); ctx.moveTo(-1,-7); ctx.lineTo(1,-7); ctx.lineTo(0,-5.5); ctx.closePath(); ctx.fill();
        // aletas
        ctx.fillStyle=d.color;
        ctx.save(); ctx.rotate(Math.sin(this.animT*6)*.3); ctx.fillRect(-9,-3, 3, 8); ctx.restore();
        ctx.save(); ctx.rotate(-Math.sin(this.animT*6)*.3); ctx.fillRect(6,-3, 3, 8); ctx.restore();
      }
      else if (d.shell){ // tortuga
        ctx.beginPath(); ctx.ellipse(0, -2, 10, 6, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#8a6a3a';
        ctx.beginPath(); ctx.ellipse(0, -2, 7, 3.5, 0, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.ellipse(0, 4, 8, 2.5, 0, 0, Math.PI*2); ctx.fill(); // base
        ctx.beginPath(); ctx.arc(dir*10, -1, 3, 0, Math.PI*2); ctx.fill();       // cabeza
        ctx.fillRect(-8+bob, 2, 3, 4); ctx.fillRect(5-bob, 2, 3, 4);              // patas
        ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(dir*11, -2, .8, 0, Math.PI*2); ctx.fill();
      }
      else if (d.hump){ // camello
        ctx.beginPath(); ctx.ellipse(0, -2, 12, 6, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-2, -7, 5, 4, 0, 0, Math.PI*2); ctx.fill();  // joroba
        ctx.beginPath(); ctx.ellipse(dir*11, -6, 3, 3.5, 0, 0, Math.PI*2); ctx.fill(); // cuello+cabeza
        ctx.fillRect(-9, 3, 3, 8); ctx.fillRect(2, 3, 3, 8); ctx.fillRect(-4, 3, 3, 7); ctx.fillRect(7, 3, 3, 8);
        ctx.fillStyle='#1a1a1a'; ctx.fillRect(dir*11, -7, 1.5, 1.5);
        ctx.fillStyle='rgba(200,120,80,.55)'; ctx.fillRect(-7, -6, 10, 4); // manta
      }
      else { // gato / perro / marmota
        const S = d.chubby ? 1.2 : 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 7*S, 4.5*S, 0, 0, Math.PI*2); ctx.fill(); // cuerpo
        ctx.beginPath(); ctx.arc(dir*6*S, -3*S, 3.5*S, 0, Math.PI*2); ctx.fill();     // cabeza
        if (d.floppy_ears){ // orejas caídas de perrito
          ctx.beginPath(); ctx.ellipse(dir*5*S, -6*S, 2, 3, dir*.4, 0, Math.PI*2); ctx.fill();
        } else { // orejas de gato
          ctx.beginPath(); ctx.moveTo(dir*4*S,-5*S); ctx.lineTo(dir*5.5*S,-8*S); ctx.lineTo(dir*7*S,-5*S); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(dir*6*S,-4.5*S); ctx.lineTo(dir*8*S,-7*S); ctx.lineTo(dir*8.5*S,-4*S); ctx.closePath(); ctx.fill();
        }
        // cola según tipo — F6: ondea con el viento
        const tw = Math.sin(this.animT*6)*2 + fur;
        if (d.tail==='fluffy'){ ctx.beginPath(); ctx.ellipse(-dir*8, -2, 3, 2.5, dir*.6+tw*.05, 0, Math.PI*2); ctx.fill(); }
        else { ctx.strokeStyle=d.color; ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.moveTo(-dir*7,0); ctx.quadraticCurveTo(-dir*11, -2+tw, -dir*10, -6+tw); ctx.stroke(); }
        ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(dir*7*S, -3.5*S, .8, 0, Math.PI*2); ctx.fill();
        if (d.crown){ ctx.fillStyle='#e8b23a'; ctx.fillRect(dir*4.5*S, -10*S, 4, 1.6); ctx.fillRect(dir*4.5*S, -11.2*S, 1.2, 1.6); ctx.fillRect(dir*6.6*S, -11.2*S, 1.2, 1.6); }
      }
    }
    else if (d.horns || (d.tail==='fluffy' && d.ears==='pointy')){
      // zorro ártico / cabrilla: cuerpo esponjoso con orejas puntiagudas
      ctx.fillStyle=d.color;
      // F6: la cola esponjosa se mece con el viento
      const foxTail = dir*.6 + fur*.18;
      ctx.beginPath(); ctx.ellipse(0, 1, 8, 5, 0, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-dir*6, -1+bob*.5 - Math.abs(fur)*.8, 4, 3.5, foxTail, 0, Math.PI*2); ctx.fill(); // cola gruesa
      ctx.beginPath(); ctx.arc(dir*6, -3, 3.8, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(dir*3,-5); ctx.lineTo(dir*4.5,-9); ctx.lineTo(dir*6.5,-5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(dir*6,-4.5); ctx.lineTo(dir*8,-8); ctx.lineTo(dir*8.5,-4); ctx.closePath(); ctx.fill();
      if (d.horns){ // cuernitos de cabra
        ctx.strokeStyle='#a89068'; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.moveTo(dir*4,-7); ctx.quadraticCurveTo(dir*3,-10, dir*2,-10); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dir*7,-7); ctx.quadraticCurveTo(dir*8,-10, dir*9,-9); ctx.stroke();
      }
      ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(dir*7, -3.5, .9, 0, Math.PI*2); ctx.fill();
    }
    else if (d.whiskers){
      // foca: cuerpo horizontal liso con aletas
      ctx.fillStyle=d.color;
      ctx.beginPath(); ctx.ellipse(0, 2, 10, 4.5, 0, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(dir*9, 0, 3.2, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-dir*10, 4, 3, 1.8, 0, 0, Math.PI*2); ctx.fill(); // cola
      ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(dir*10.5, -.5, .9, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(60,60,60,.5)'; ctx.lineWidth=.8;
      ctx.beginPath(); ctx.moveTo(dir*11,1); ctx.lineTo(dir*13,0); ctx.moveTo(dir*11,1.5); ctx.lineTo(dir*13,2); ctx.stroke();
    }
    else if (d.tail==='curl'){
      // mono: cuerpo con cola enroscada
      ctx.fillStyle=d.color;
      ctx.beginPath(); ctx.ellipse(0, 1, 6, 5, 0, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(dir*4, -5, 3.5, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle=d.color; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(-dir*7, -1, 3.5, dir*1.2, dir*4.2); ctx.stroke(); // cola curva
      ctx.beginPath(); ctx.arc(dir*5, -8, 1.8, 0, Math.PI*2); ctx.stroke();       // orejitas
      ctx.fillStyle='#e8c8a0'; ctx.beginPath(); ctx.arc(dir*4, -4, 2, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(dir*5, -5, .8, 0, Math.PI*2); ctx.fill();
    }
    else if (this.def.kind==='bird'){
      // aves: pajarillos, paloma, loro, halcón, cuervo, libélula, alma libre
      if (d.glow && this.type==='firefly'){
        const tw = (Math.sin(this.animT*5)+1)/2;
        ctx.fillStyle=`rgba(255,233,138,${.3+tw*.7})`;
        ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle=`rgba(255,233,138,${tw*.25})`;
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
      }
      else if (this.type==='free_soul'){
        // alma liberada: llama suave flotante
        const fl = Math.sin(this.animT*4)*2;
        ctx.fillStyle='rgba(176,232,255,.85)';
        ctx.beginPath();
        ctx.moveTo(0,-10-fl); ctx.quadraticCurveTo(5,-2, 0,7); ctx.quadraticCurveTo(-5,-2, 0,-10-fl);
        ctx.fill();
        ctx.fillStyle='rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.arc(0,-2, 2, 0, Math.PI*2); ctx.fill();
      }
      else {
        const flap = Math.sin(this.animT*14)*6;
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.ellipse(0,0, 6, 4, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-2,-3, 3, 2.5, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-2,-2); ctx.quadraticCurveTo(-10, -4-flap, -13, -1-flap); ctx.quadraticCurveTo(-8, 2, -2, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle='#1a1a1a'; ctx.beginPath(); ctx.arc(0,-4, 1, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle= this.type==='parrot' ? '#e8b23a' : '#e88030';
        ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(7,-2); ctx.lineTo(4,-1); ctx.closePath(); ctx.fill();
        if (d.crest){ ctx.fillStyle=d.color; ctx.beginPath(); ctx.moveTo(-1,-5); ctx.lineTo(1,-8); ctx.lineTo(2,-5); ctx.closePath(); ctx.fill(); }
        if (this.type==='dragonfly'){
          ctx.fillStyle='rgba(180,220,250,.6)';
          ctx.beginPath(); ctx.ellipse(-2,-2, 7, 1.5, .3, 0, Math.PI*2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-2, 0, 7, 1.5, -.3, 0, Math.PI*2); ctx.fill();
        }
      }
    }
    else {
      // pequeños hopper: conejo, ardilla, ratón, rana, lagartija...
      const scale = (this.def.h<=10) ? .8 : 1;
      if (this.type==='frog' || this.type==='golden_frog'){
        const squat = this.onGround ? 0 : -2;
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.ellipse(0, 2+squat*.3, 6, 4, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(dir*4, -2, 3.2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(dir*5, -3, 1.4, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(dir*2.5, -3.5, 1.4, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#1a1a1a';
        ctx.beginPath(); ctx.arc(dir*5, -3, .7, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(dir*2.5, -3.5, .7, 0, Math.PI*2); ctx.fill();
        if (d.glow){ ctx.fillStyle='rgba(232,200,50,.25)'; ctx.beginPath(); ctx.arc(0,0, 9, 0, Math.PI*2); ctx.fill(); }
      }
      else if (this.type==='lizard'){
        const wig = Math.sin(this.animT*12)*2;
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.ellipse(0, 2, 6, 3, 0, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle=d.color; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(-6,2); ctx.quadraticCurveTo(-11, 2+wig, -13, wig); ctx.stroke();
        ctx.beginPath(); ctx.arc(dir*6, 1, 2.2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#1a1a1a'; ctx.fillRect(dir*6, 0, 1.5, 1.5);
      }
      else {
        // conejo / ardilla / ratón / pingüinos pequeños genéricos
        const c = Math.sin(this.animT*8)*1.5;
        ctx.fillStyle=d.color;
        ctx.beginPath(); ctx.ellipse(0, 2, 7*scale, 5*scale, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dir*5*scale, -2, 4*scale, 4*scale, 0, 0, Math.PI*2); ctx.fill();
        if (d.tail==='fluffy'){ // cola esponjosa de ardilla
          ctx.beginPath(); ctx.ellipse(-dir*8, -2, 3.5, 5, dir*0.5, 0, Math.PI*2); ctx.fill();
        } else if (d.ears==='long'){ // orejas de conejo
          ctx.beginPath(); ctx.ellipse(dir*4-1, -9+c, 1.5, 4+c*0.4, 0, 0, Math.PI*2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(dir*4+2, -8-c, 1.5, 3.5, 0, 0, Math.PI*2); ctx.fill();
        } else if (d.tail==='thin'){ // cola fina de ratón
          ctx.strokeStyle=d.color; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(-dir*7,2); ctx.quadraticCurveTo(-dir*12,-2,-dir*10,-6); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(dir*4.5, -1, 2, 2.2, 0, 0, Math.PI*2); ctx.fill(); // orejitas redondas
        }
        ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(dir*6, -3, 1.2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#e8a0a0';
        ctx.beginPath(); ctx.arc(-dir*7, 3, 2, 0, Math.PI*2); ctx.fill();
      }
    }

    // corazoncito si ya fue acariciado
    if (this.petted){
      ctx.fillStyle='rgba(255,138,160,.85)';
      ctx.font='8px sans-serif'; ctx.textAlign='center';
      ctx.fillText('♥', 0, -14);
    }
    ctx.restore();
  }
}

// ============================================================
// F6.2: MASCOTA — el gato de la portada. Primera mascota
// coleccionable: se obtiene al nivel 5. No combate (no hace
// nada), te sigue, los enemigos NO pueden dañarle y dice
// "miau" de vez en cuando. Se puede acariciar y renombrar.
// ============================================================
export class Pet {
  constructor(x, y){
    this.x=x; this.y=y; this.vx=0; this.vy=0;
    this.w=14; this.h=12;
    this.dir=1; this.onGround=false; this.hitWall=false;
    this.animT=Math.random()*10;
    this.name = 'Michi';            // renombrable
    this.meowT = 3 + Math.random()*5;
    this.petCd = 0; this.loveT = 0; // cooldown y efectos al acariciar
    this.teleCd = 0;
  }
  update(dt, world, game){
    this.animT += dt;
    if (this.petCd > 0) this.petCd -= dt;
    if (this.loveT > 0) this.loveT -= dt;
    if (this.teleCd > 0) this.teleCd -= dt;
    const p = game.player;
    const d = Math.hypot(p.x-this.x, p.y-this.y);
    // seguir al dueño: camina hacia él si está lejos, se queda cerca si no
    if (d > 26){
      this.dir = Math.sign(p.x-this.x) || 1;
      const spd = d > 120 ? 150 : 66;   // corre si te alejas mucho
      this.vx = this.dir * spd;
      // salto si hay un bloque delante o si el dueño está arriba
      const frontSolid = world.solid(Math.floor((this.x+this.dir*10)/16), Math.floor(this.y/16));
      const aboveSolid = world.solid(Math.floor(this.x/16), Math.floor((this.y-this.h/2-2)/16));
      if (this.onGround && (frontSolid || p.y < this.y-24)) this.vy = -190;
      if (this.onGround && aboveSolid && Math.random()<.1) this.vy = -170;
    } else {
      this.vx *= .8;
    }
    this.vy += 830*dt;
    moveCollide(this, world, dt);
    // teleport de rescate si te pierde (o cae del mundo)
    if (d > 700 || this.y > (world.h+4)*TILE){
      if (this.teleCd <= 0){
        this.x = p.x; this.y = p.y - 20; this.vx = 0; this.vy = 0;
        this.teleCd = 3;
        game.particles.burst(this.x, this.y, 10, '#e8d8ff', 60);
      }
    }
    // ¡miau! de vez en cuando
    this.meowT -= dt;
    if (this.meowT <= 0){
      this.meowT = 6 + Math.random()*9;
      if (Math.abs(p.x-this.x) < 340){   // solo si el dueño está cerca (se oye)
        game.sfx('meow');
        game.floatTexts.add(this.x, this.y-16, '♪', '#ffd8a8');
      }
    }
  }
  // acariciar: corazones + ronroneo
  pet(game){
    if (this.petCd > 0) return false;
    this.petCd = 1.2; this.loveT = 1.2;
    game.sfx('meow'); game.sfx('purr');
    game.particles.burst(this.x, this.y-8, 8, '#ff8aa0', 46);
    game.floatTexts.add(this.x, this.y-20, '♥', '#ff8aa0');
    this.meowT = Math.min(this.meowT, .4);
    return true;
  }
  draw(ctx, cam, game){
    const x = this.x-cam.x, y = this.y-cam.y;
    ctx.save(); ctx.translate(x,y);
    const dir = this.dir;
    const bob = Math.sin(this.animT*8)*1.1;
    const wv = game ? game.renderer.wind() : 0;
    const fur = Math.sin(this.animT*4)*(0.6+Math.abs(wv)*2.2)*(wv>=0?1:-1)+wv*1.6;
    // cuerpo de gato (mismo estilo que los critters felinos)
    ctx.fillStyle = '#e8a85a';                       // naranja de la portada
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.5, 0, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(dir*6, -3, 3.5, 0, Math.PI*2); ctx.fill();
    // orejas
    ctx.beginPath(); ctx.moveTo(dir*4,-5); ctx.lineTo(dir*5.5,-8); ctx.lineTo(dir*7,-5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(dir*6,-4.5); ctx.lineTo(dir*8,-7); ctx.lineTo(dir*8.5,-4); ctx.closePath(); ctx.fill();
    // cola ondeando
    const tw = Math.sin(this.animT*6)*2 + fur;
    ctx.strokeStyle = '#e8a85a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-dir*7,0); ctx.quadraticCurveTo(-dir*11, -2+tw, -dir*10, -6+tw); ctx.stroke();
    // ojo + hocico
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(dir*7, -3.5, .8, 0, Math.PI*2); ctx.fill();
    // patitas
    ctx.fillStyle = '#d89448';
    ctx.fillRect(-6+bob*.5, 2, 2.5, 3); ctx.fillRect(3.5-bob*.5, 2, 2.5, 3);
    // nombre encima
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.font = 'bold 8px sans-serif'; ctx.textAlign='center';
    ctx.fillText(this.name, 0, -14);
    // corazón al acariciar
    if (this.loveT > 0){
      ctx.fillStyle = `rgba(255,138,160,${Math.min(1,this.loveT)})`;
      ctx.font = '10px sans-serif';
      ctx.fillText('♥', 0, -22);
    }
    ctx.restore();
  }
}

// ============================================================
// NPC — personajes con nombre, diálogo y misión (F4)
// ============================================================
export class NPC {
  constructor(npcId, x, y){
    const def = NPCS[npcId];
    if (!def) throw new Error('NPC desconocido: ' + npcId);
    this.id = npcId;
    this.def = def;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.w = def.size[0]; this.h = def.size[1];
    this.state = 'idle';
    this.timer = 0;
    this.facing = 1;
    this.animT = 0;
    this.interactRadius = 42;
    this.talked = false;       // ya hablaste en esta vida de la entidad
  }

  update(dt, player, world){
    this.animT += dt;
    // F6.3 bugfix: gravedad + colisión reales — antes los NPCs cruzaban el
    // terreno sin física (solo invertían velocidad) y acababan bajo tierra.
    if (this.def.behavior !== 'float') this.vy += 830 * dt;
    switch (this.def.behavior){
      case 'idle':
        this.vx = 0;
        break;
      case 'wander': {
        if (this.timer <= 0){
          this.vx = (Math.random()-.5) * 26;
          if (Math.abs(this.vx) > 4) this.facing = Math.sign(this.vx);
          this.timer = 1.5 + Math.random()*2.5;
        }
        this.timer -= dt;
        // borde de plataforma: no caminar hacia un hueco (comprobado en el suelo)
        if (this.onGround && Math.abs(this.vx) > 1){
          const footY = Math.floor((this.y + this.h/2 + 2) / 16);
          const ahead = Math.floor((this.x + Math.sign(this.vx)*(this.w/2+2)) / 16);
          if (world && !world.solid(ahead, footY)) this.vx = -this.vx;
        }
        break;
      }
      case 'follow': {
        // aliado: te sigue a distancia si te alejas mucho (con física)
        const dx = player.x - this.x;
        if (Math.abs(dx) > 90){ this.vx = Math.sign(dx) * 62; this.facing = Math.sign(dx); }
        else this.vx = 0;
        // salto si hay un bloque delante (puede subir colinas contigo)
        if (this.onGround && Math.abs(this.vx) > 1){
          const ahead = Math.floor((this.x + Math.sign(this.vx)*(this.w/2+2)) / 16);
          const midY = Math.floor(this.y / 16);
          if (world && world.solid(ahead, midY)) this.vy = -250;
        }
        break;
      }
      case 'float': {
        this.y += Math.sin(this.animT * 1.4) * 0.22;
        break;
      }
    }
    // F6.3: colisión con el terreno (misma física que critters/mascota)
    if (this.def.behavior !== 'float' && world){
      moveCollide(this, world, dt);
      // rescate: si el spawn le dejó dentro de un bloque, subirlo a la superficie
      const tx = Math.floor(this.x/16), ty = Math.floor(this.y/16);
      if (world.solid(tx, ty)){
        let sy = ty, guard = 0;
        while (guard++ < 48 && world.solid(tx, sy)) sy--;
        this.y = sy*16 - this.h/2 - 1;
        this.vy = 0;
      }
    }
  }

  canInteract(player){
    const dx = player.x - this.x, dy = player.y - this.y;
    return dx*dx + dy*dy < this.interactRadius * this.interactRadius;
  }

  draw(ctx, cam){
    const sx = this.x - cam.x, sy = this.y - cam.y;
    if (sx < -40 || sx > ctx.canvas.width + 40) return;
    const def = this.def, dir = this.facing;
    ctx.save();
    ctx.translate(sx, sy);
    // aura de aliado importante (essential)
    if (def.essential){
      ctx.fillStyle = 'rgba(255,215,0,.10)';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI*2); ctx.fill();
    }
    // cuerpo
    const bob = this.def.behavior==='float' ? Math.sin(this.animT*2)*2
              : Math.abs(this.vx) > 4 ? Math.abs(Math.sin(this.animT*8))*1.5 : 0;
    ctx.translate(0, -bob);
    ctx.fillStyle = def.color;
    // túnica/cuerpo
    ctx.beginPath();
    ctx.moveTo(-this.w/2, this.h/2);
    ctx.quadraticCurveTo(-this.w/2, -this.h/2, 0, -this.h/2);
    ctx.quadraticCurveTo(this.w/2, -this.h/2, this.w/2, this.h/2);
    ctx.closePath(); ctx.fill();
    // cabeza
    ctx.fillStyle = '#e8c8a8';
    ctx.beginPath(); ctx.arc(dir*2, -this.h/2+1, this.w/2.6, 0, Math.PI*2); ctx.fill();
    // icono distintivo del NPC sobre la cabeza
    ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(def.icon, 0, -this.h/2 - 4);
    // ojos
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(dir*2 + dir*2, -this.h/2+1, .8, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// PARTÍCULAS
// ============================================================
export class Particles {
  constructor(){ this.list = []; }
  burst(x, y, n, color, spd=80){
    for (let i=0;i<n;i++){
      const a = Math.random()*Math.PI*2, s = spd*(0.3+Math.random()*0.7);
      this.list.push({ x, y, vx:Math.cos(a)*s, vy:Math.sin(a)*s - 30, life:0.4+Math.random()*0.4, t:0, color, size:1.5+Math.random()*2 });
    }
  }
  update(dt){
    for (const p of this.list){
      p.t += dt; p.vy += 200*dt; p.x += p.vx*dt; p.y += p.vy*dt;
    }
    this.list = this.list.filter(p => p.t < p.life);
  }
  draw(ctx, cam){
    for (const p of this.list){
      const a = 1 - p.t/p.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x-cam.x-p.size/2, p.y-cam.y-p.size/2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
