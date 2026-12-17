// ============================================================
// ROTTEN EMPIRE — Fase 3 · render.js
// Dibujo del mundo, parallax por bioma, clima e iluminación
// ============================================================
import { T, TILE_DEF } from './data.js';
import { BIOMES } from './biomas.js';
import { TILE } from './world.js';
import { clamp } from './utils.js';

const DPR = Math.min(devicePixelRatio || 1, 2);

export class Renderer {
  constructor(canvas){
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    addEventListener('resize', ()=> this.resize());
    // patrón de puntitos (detalle de tiles) pre-generado
    this.noisePat = this._makeNoise();
  }
  resize(){
    this.w = innerWidth; this.h = innerHeight;
    this.cv.width = this.w * DPR; this.cv.height = this.h * DPR;
    this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
    this.ctx.setTransform(DPR,0,0,DPR,0,0);
    this.ctx.imageSmoothingEnabled = false;
  }
  _makeNoise(){
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,.08)';
    for (let i=0;i<26;i++) x.fillRect(Math.random()*32|0, Math.random()*32|0, 1, 1);
    x.fillStyle = 'rgba(255,255,255,.05)';
    for (let i=0;i<18;i++) x.fillRect(Math.random()*32|0, Math.random()*32|0, 1, 1);
    return this.ctx.createPattern(c, 'repeat');
  }

  // ---------------- FONDO / PARALLAX ----------------
  // biome id del contrato biomas.js; siluetas según identidad del bioma
  drawBackground(ctx, cam, biomeId){
    const b = BIOMES[biomeId] || BIOMES.bosque;
    if (biomeId === 'caverna'){
      const g = ctx.createLinearGradient(0,0,0,this.h);
      g.addColorStop(0,'#241f2e'); g.addColorStop(1,'#120e18');
      ctx.fillStyle = g; ctx.fillRect(0,0,this.w,this.h);
      ctx.fillStyle = '#3a3048';
      this._parallaxShapes(ctx, cam, 0.25, 90, this.h*0.55, 'rock');
      ctx.fillStyle = '#2b2438';
      this._parallaxShapes(ctx, cam, 0.45, 70, this.h*0.75, 'rock');
    } else {
      // cielo del bioma
      const g = ctx.createLinearGradient(0,0,0,this.h);
      g.addColorStop(0, b.tiles.skyTop); g.addColorStop(1, b.tiles.skyBot);
      ctx.fillStyle = g; ctx.fillRect(0,0,this.w,this.h);
      // sol/luna según ambiente
      const warm = ['desierto','ciudad_rica'].includes(biomeId);
      ctx.fillStyle = warm ? 'rgba(255,250,220,.95)' : 'rgba(255,244,214,.9)';
      ctx.beginPath(); ctx.arc(this.w*0.78, this.h*0.2, warm?42:32, 0, Math.PI*2); ctx.fill();
      // 3 capas de parallax con siluetas por bioma
      const kind = this._bgKind(biomeId);
      ctx.fillStyle = b.parallax[0];
      this._parallaxShapes(ctx, cam, 0.08, 130, this.h*0.62, kind.far);
      ctx.fillStyle = b.parallax[1];
      this._parallaxShapes(ctx, cam, 0.18, 100, this.h*0.72, kind.mid);
      ctx.fillStyle = b.parallax[2];
      this._parallaxShapes(ctx, cam, 0.32, 70, this.h*0.84, kind.near);
    }
  }
  _bgKind(id){
    switch(id){
      case 'desierto':     return { far:'dune', mid:'dune', near:'cactus' };
      case 'nieve':        return { far:'hill', mid:'hill', near:'pine' };
      case 'montana':      return { far:'peak', mid:'hill', near:'rocky' };
      case 'jungla':       return { far:'hill', mid:'forest', near:'forest' };
      case 'pantano':      return { far:'hill', mid:'swampTree', near:'swampTree' };
      case 'reino_castillo': return { far:'tower', mid:'tower', near:'wall' };
      case 'zona_jefe':    return { far:'peak', mid:'spike', near:'spike' };
      case 'reino_natal':  return { far:'hill', mid:'ruin', near:'ruin' };
      case 'ciudad_pobre': case 'ciudad_rica': return { far:'roofline', mid:'roofline', near:'roofline' };
      default:             return { far:'hill', mid:'hill', near:'forest' }; // bosque
    }
  }

  // Siluetas repetidas según scroll (determinista por índice)
  _parallaxShapes(ctx, cam, factor, size, baseY, kind){
    const spacing = size * 1.4;
    const off = cam.x * factor;
    const i0 = Math.floor(off/spacing) - 1;
    const n = Math.ceil(this.w/spacing) + 3;
    for (let i=i0; i<i0+n; i++){
      const x = i*spacing - off;
      const r = Math.abs(Math.sin(i*127.1)*43758.545) % 1;  // pseudo-hash estable
      const s = size * (0.7 + r*0.6);
      const y = baseY - s*0.4 + Math.sin(i*3.7)*10;
      if (kind==='hill'){
        ctx.beginPath();
        ctx.moveTo(x-s, baseY+s);
        ctx.quadraticCurveTo(x, y-s*0.9, x+s, baseY+s);
        ctx.closePath(); ctx.fill();
      } else if (kind==='dune'){
        // duna asimétrica (cresta desplazada, viento)
        ctx.beginPath();
        ctx.moveTo(x-s, baseY+s);
        ctx.quadraticCurveTo(x-s*0.3, y-s*0.5, x+s*0.25, y);
        ctx.quadraticCurveTo(x+s*0.6, y+s*0.3, x+s, baseY+s);
        ctx.closePath(); ctx.fill();
      } else if (kind==='cactus'){
        // cardón del desierto
        const th = s*1.2;
        ctx.fillRect(x-2.5, baseY-th, 5, th);
        ctx.fillRect(x-9, baseY-th*0.7, 4, 4);
        ctx.fillRect(x-9, baseY-th*0.7-8, 4, 9);
        ctx.fillRect(x+5, baseY-th*0.55, 4, 4);
        ctx.fillRect(x+5, baseY-th*0.55-6, 4, 7);
      } else if (kind==='forest'){
        for (let k=-1;k<=1;k++){
          const tx = x + k*s*0.5;
          const th = s*(0.9 + Math.sin(i*7.3+k)*0.25);
          ctx.beginPath();
          ctx.moveTo(tx-6, baseY+20); ctx.lineTo(tx, baseY-th); ctx.lineTo(tx+6, baseY+20);
          ctx.closePath(); ctx.fill();
        }
      } else if (kind==='pine'){
        for (let k=-1;k<=1;k++){
          const tx = x + k*s*0.5, th = s*(0.9 + Math.sin(i*5.1+k)*0.2);
          ctx.beginPath();
          ctx.moveTo(tx-6, baseY+16); ctx.lineTo(tx, baseY-th); ctx.lineTo(tx+6, baseY+16);
          ctx.closePath(); ctx.fill();
          ctx.fillRect(tx-1, baseY+4, 2, 12);
        }
      } else if (kind==='peak'){
        ctx.beginPath();
        ctx.moveTo(x-s, baseY+s); ctx.lineTo(x, y-s); ctx.lineTo(x+s, baseY+s);
        ctx.closePath(); ctx.fill();
        const prevFill = ctx.fillStyle;
        ctx.fillStyle='rgba(255,255,255,.7)';
        ctx.beginPath();
        ctx.moveTo(x, y-s); ctx.lineTo(x-s*0.28, y+s*0.08);
        ctx.lineTo(x-s*0.12, y+s*0.0); ctx.lineTo(x+s*0.06, y+s*0.1);
        ctx.lineTo(x+s*0.2, y-s*0.03); ctx.lineTo(x+s*0.3, y+s*0.04);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = prevFill;
      } else if (kind==='rocky'){
        ctx.beginPath(); ctx.ellipse(x, baseY+8, s*0.7, s*0.5, 0, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x+s*0.6, baseY+16, s*0.4, s*0.3, 0, 0, Math.PI*2); ctx.fill();
      } else if (kind==='tower'){
        const th = s*1.8;
        ctx.fillRect(x-s*0.22, baseY-th, s*0.44, th);
        ctx.fillRect(x-s*0.34, baseY-th, s*0.68, s*0.18);
        for (let m=-1;m<=1;m++) ctx.fillRect(x+m*s*0.22-s*0.07, baseY-th-s*0.14, s*0.14, s*0.16);
      } else if (kind==='wall'){
        const th = s*0.9;
        ctx.fillRect(x-s*0.8, baseY-th, s*1.6, th);
        for (let m=0;m<3;m++) ctx.fillRect(x-s*0.8+m*s*0.62, baseY-th-s*0.14, s*0.2, s*0.16);
      } else if (kind==='ruin'){
        const th = s*0.8*(0.5+((i*13)%5)/8);
        ctx.fillRect(x-s*0.6, baseY-th, s*0.35, th);
        ctx.fillRect(x+s*0.15, baseY-th*0.6, s*0.3, th*0.6);
      } else if (kind==='roofline'){
        const th = s*0.9;
        ctx.fillRect(x-s*0.5, baseY-th, s, th);
        ctx.beginPath();
        ctx.moveTo(x-s*0.55, baseY-th); ctx.lineTo(x, baseY-th-s*0.4); ctx.lineTo(x+s*0.55, baseY-th);
        ctx.closePath(); ctx.fill();
      } else if (kind==='spike'){
        ctx.beginPath();
        ctx.moveTo(x-s*0.4, baseY+s); ctx.lineTo(x, baseY-s*1.3); ctx.lineTo(x+s*0.4, baseY+s);
        ctx.closePath(); ctx.fill();
      } else if (kind==='swampTree'){
        const th = s*1.1;
        ctx.fillRect(x-2, baseY-th, 4, th);
        for (let m=-1;m<=1;m+=2){
          ctx.beginPath();
          ctx.ellipse(x+m*s*0.35, baseY-th+s*0.1, s*0.3, s*0.16, m*0.3, 0, Math.PI*2); ctx.fill();
        }
      } else { // rock
        ctx.beginPath();
        ctx.ellipse(x, y, s*0.6, s*0.4, 0, 0, Math.PI*2); ctx.fill();
      }
    }
  }

  // ---------------- TILES ----------------
  drawTiles(ctx, world, cam, game){
    const x0 = Math.max(0, Math.floor(cam.x/TILE) - 1);
    const x1 = Math.min(world.w-1, Math.ceil((cam.x+this.w)/TILE));
    const y0 = Math.max(0, Math.floor(cam.y/TILE) - 1);
    const y1 = Math.min(world.h-1, Math.ceil((cam.y+this.h)/TILE));
    const px = TILE; // tamaño en pantalla (1:1)

    // Buffer del progreso de minado (grieta)
    const mineKey = game.mineTile ? game.mineTile.x+','+game.mineTile.y : null;

    for (let ty=y0; ty<=y1; ty++){
      for (let tx=x0; tx<=x1; tx++){
        const t = world.get(tx,ty);
        if (t===T.AIR) continue;
        const sx = tx*px - cam.x, sy = ty*px - cam.y;
        const d = TILE_DEF[t];
        if (!d) continue;

        // Base
        ctx.fillStyle = d.col;
        ctx.fillRect(sx, sy, px, px);

        // Detalles por tipo
        switch(t){
          case T.GRASS: {
            ctx.fillStyle = d.top;
            ctx.fillRect(sx, sy, px, 4);
            const hash = (tx*73+ty*151)%7;
            if (hash<3) ctx.fillRect(sx+hash*4, sy+4, 2, 3);
            ctx.fillStyle='rgba(0,0,0,.12)';
            if ((tx+ty)%3===0) ctx.fillRect(sx+9, sy+10, 4, 4);
            break;
          }
          case T.DIRT: case T.SAND: {
            ctx.fillStyle='rgba(0,0,0,.10)';
            if ((tx*7+ty*13)%5===0) ctx.fillRect(sx+3, sy+6, 4, 3);
            if ((tx*3+ty*11)%7===0) ctx.fillRect(sx+10, sy+2, 3, 4);
            break;
          }
          case T.STONE: {
            ctx.fillStyle='rgba(255,255,255,.10)';
            ctx.fillRect(sx+2, sy+2, 5, 3);
            ctx.fillStyle='rgba(0,0,0,.18)';
            ctx.fillRect(sx+9, sy+9, 5, 4);
            ctx.strokeStyle='rgba(0,0,0,.15)'; ctx.lineWidth=1;
            ctx.strokeRect(sx+.5, sy+.5, px-1, px-1);
            break;
          }
          case T.COAL: case T.IRON: case T.GOLD: case T.GEM: {
            // base roca + vetas
            ctx.fillStyle = '#6e6e73'; ctx.fillRect(sx, sy, px, px);
            const c = d.spark;
            ctx.fillStyle = c;
            const h1 = (tx*31+ty*57)%13;
            ctx.fillRect(sx+2+h1%3, sy+3, 4, 4);
            ctx.fillRect(sx+9-h1%4, sy+9, 4, 4);
            if (t===T.GEM){ ctx.globalAlpha=.5; ctx.fillRect(sx+6, sy+2, 3, 3); ctx.globalAlpha=1; }
            break;
          }
          case T.WOOD: {
            ctx.fillStyle='rgba(0,0,0,.22)';
            ctx.fillRect(sx+3, sy, 2, px); ctx.fillRect(sx+11, sy, 2, px);
            ctx.fillStyle='rgba(255,255,255,.08)';
            ctx.fillRect(sx+7, sy, 2, px);
            break;
          }
          case T.LEAF: {
            ctx.fillStyle = 'rgba(0,0,0,.12)';
            ctx.fillRect(sx+2, sy+2, 4, 4); ctx.fillRect(sx+9, sy+8, 4, 4);
            ctx.fillStyle='rgba(120,200,90,.35)';
            ctx.fillRect(sx+8, sy+1, 4, 3);
            break;
          }
          case T.PLANK: {
            ctx.strokeStyle='rgba(0,0,0,.2)'; ctx.lineWidth=1;
            ctx.strokeRect(sx+.5, sy+.5, px-1, px-1);
            ctx.fillStyle='rgba(0,0,0,.15)';
            ctx.fillRect(sx, sy+7, px, 1);
            break;
          }
          case T.BEDROCK: {
            ctx.fillStyle='rgba(255,255,255,.05)';
            ctx.fillRect(sx+3, sy+3, 3, 3); ctx.fillRect(sx+10, sy+9, 3, 3);
            ctx.fillStyle='rgba(0,0,0,.4)';
            ctx.fillRect(sx+8, sy+2, 5, 3);
            break;
          }
          case T.TORCH: {
            const flick = Math.sin(game.time*10 + tx*3)*1.5;
            ctx.fillStyle='#7a5a2a'; ctx.fillRect(sx+7, sy+6, 2, 8);
            ctx.fillStyle='#ffcc55';
            ctx.beginPath(); ctx.arc(sx+8, sy+5+flick*.4, 3, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle='rgba(255,220,120,.25)';
            ctx.beginPath(); ctx.arc(sx+8, sy+5+flick*.4, 6, 0, Math.PI*2); ctx.fill();
            break;
          }
          case T.WORKBENCH: {
            ctx.fillStyle='#8a6a3a'; ctx.fillRect(sx+1, sy+5, 14, 3);
            ctx.fillStyle='#6a4a2a'; ctx.fillRect(sx+2, sy+8, 2, 7); ctx.fillRect(sx+12, sy+8, 2, 7);
            ctx.fillStyle='#c0c0c8'; ctx.fillRect(sx+4, sy+3, 4, 2);
            break;
          }
          case T.FURNACE: {
            const flick = Math.sin(game.time*8+tx)*2;
            ctx.fillStyle='#55555c'; ctx.fillRect(sx, sy+2, px, 12);
            ctx.fillStyle=`rgb(${200+flick*10|0},${90+flick*15|0},30)`;
            ctx.fillRect(sx+4, sy+7, 8, 5);
            ctx.fillStyle='#333338'; ctx.fillRect(sx, sy+2, px, 2);
            break;
          }
          case T.ANVIL: {
            ctx.fillStyle='#4a4a54'; ctx.fillRect(sx+2, sy+6, 12, 4); ctx.fillRect(sx+6, sy+10, 4, 4);
            ctx.fillStyle='#6a6a76'; ctx.fillRect(sx+1, sy+4, 14, 3);
            break;
          }
          case T.CAVE_FLOWER: {
            const sway = Math.sin(game.time*2+tx)*1.5;
            ctx.strokeStyle='#4a7a5a'; ctx.lineWidth=1;
            ctx.beginPath(); ctx.moveTo(sx+8, sy+14); ctx.quadraticCurveTo(sx+8+sway, sy+8, sx+8+sway, sy+5); ctx.stroke();
            ctx.fillStyle='#8ad0ff';
            ctx.beginPath(); ctx.arc(sx+8+sway, sy+4, 3, 0, Math.PI*2); ctx.fill();
            break;
          }
          case T.MUSHROOM: {
            ctx.fillStyle='#e8e0d0'; ctx.fillRect(sx+7, sy+9, 2, 5);
            ctx.fillStyle='#d96a6a';
            ctx.beginPath(); ctx.ellipse(sx+8, sy+9, 5, 3.5, 0, Math.PI, 0); ctx.fill();
            ctx.fillStyle='rgba(255,255,255,.5)'; ctx.fillRect(sx+6, sy+7, 2, 1);
            break;
          }
          case T.COBWEB: {
            ctx.strokeStyle='rgba(220,220,235,.7)'; ctx.lineWidth=1;
            ctx.beginPath();
            ctx.moveTo(sx,sy); ctx.lineTo(sx+8,sy+8);
            ctx.moveTo(sx+16,sy); ctx.lineTo(sx+8,sy+8);
            ctx.moveTo(sx,sy+16); ctx.lineTo(sx+8,sy+8);
            ctx.moveTo(sx+16,sy+16); ctx.lineTo(sx+8,sy+8);
            ctx.moveTo(sx+3,sy+2); ctx.lineTo(sx+13,sy+2);
            ctx.stroke();
            break;
          }
          case T.LAVA: {
            const w = Math.sin(game.time*3 + tx*2)*2;
            ctx.fillStyle='#ff8a2a'; ctx.fillRect(sx, sy+3+w, px, px-3-w);
            ctx.fillStyle='rgba(255,220,80,.5)';
            ctx.fillRect(sx+2, sy+4+w, 5, 2); ctx.fillRect(sx+9, sy+6, 4, 2);
            break;
          }
          case T.SANDSTONE: {
            ctx.fillStyle='rgba(0,0,0,.10)';
            ctx.fillRect(sx, sy+5, px, 1); ctx.fillRect(sx, sy+11, px, 1);
            ctx.fillStyle='rgba(255,255,255,.08)';
            ctx.fillRect(sx+2, sy+2, 4, 2); ctx.fillRect(sx+10, sy+8, 3, 2);
            break;
          }
          case T.CACTUS: {
            ctx.fillStyle='#3d8a3d';
            ctx.fillRect(sx+6, sy, 4, px);
            ctx.fillRect(sx+2, sy+6, 4, 3); ctx.fillRect(sx+2, sy+2, 3, 6);
            ctx.fillRect(sx+10, sy+8, 4, 3); ctx.fillRect(sx+11, sy+4, 3, 6);
            ctx.fillStyle='rgba(255,255,255,.15)';
            ctx.fillRect(sx+7, sy, 1, px);
            // espinas
            ctx.fillStyle='#e8e8c8';
            ctx.fillRect(sx+6, sy+4, 1, 1); ctx.fillRect(sx+9, sy+10, 1, 1); ctx.fillRect(sx+7, sy+13, 1, 1);
            break;
          }
          case T.CAMPFIRE: {
            const flick = Math.sin(game.time*9 + tx*7)*2;
            // troncos cruzados
            ctx.fillStyle='#6a4a2a';
            ctx.save(); ctx.translate(sx+8, sy+12); ctx.rotate(.4); ctx.fillRect(-7,-1.5,14,3); ctx.restore();
            ctx.save(); ctx.translate(sx+8, sy+12); ctx.rotate(-.4); ctx.fillRect(-7,-1.5,14,3); ctx.restore();
            // llama
            ctx.fillStyle='#ff9a3a';
            ctx.beginPath();
            ctx.moveTo(sx+8, sy+2+flick*.4);
            ctx.quadraticCurveTo(sx+12, sy+7+flick, sx+8, sy+12);
            ctx.quadraticCurveTo(sx+4, sy+7+flick, sx+8, sy+2+flick*.4);
            ctx.fill();
            ctx.fillStyle='#ffe070';
            ctx.beginPath();
            ctx.moveTo(sx+8, sy+5+flick*.3);
            ctx.quadraticCurveTo(sx+10, sy+8, sx+8, sy+11);
            ctx.quadraticCurveTo(sx+6, sy+8, sx+8, sy+5+flick*.3);
            ctx.fill();
            // resplandor
            ctx.fillStyle='rgba(255,170,80,.15)';
            ctx.beginPath(); ctx.arc(sx+8, sy+9, 12+flick, 0, Math.PI*2); ctx.fill();
            break;
          }
          case T.GLASS: {
            ctx.fillStyle = 'rgba(180,220,240,.25)';
            ctx.fillRect(sx, sy, px, px);
            ctx.strokeStyle='rgba(220,240,255,.55)'; ctx.lineWidth=1;
            ctx.strokeRect(sx+.5, sy+.5, px-1, px-1);
            ctx.fillStyle='rgba(255,255,255,.35)';
            ctx.fillRect(sx+3, sy+2, 2, 8); // reflejo diagonal
            break;
          }
          // ---------- Fase 3 ----------
          case T.SNOW: {
            ctx.fillStyle='#ffffff';
            ctx.fillRect(sx, sy, px, 3);
            ctx.fillStyle='rgba(255,255,255,.18)';
            const h1=(tx*13+ty*7)%9; ctx.fillRect(sx+h1, sy+5, 3, 2);
            break;
          }
          case T.ICE: {
            ctx.fillStyle='rgba(220,245,255,.35)';
            ctx.fillRect(sx+2, sy+2, 5, 3); ctx.fillRect(sx+9, sy+8, 4, 3);
            ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.lineWidth=1;
            ctx.beginPath(); ctx.moveTo(sx+2, sy+13); ctx.lineTo(sx+8, sy+7); ctx.stroke();
            break;
          }
          case T.MARBLE: {
            ctx.strokeStyle='rgba(160,150,140,.35)'; ctx.lineWidth=1;
            ctx.beginPath(); ctx.moveTo(sx+2, sy+2);
            ctx.quadraticCurveTo(sx+8, sy+8, sx+13, sy+5); ctx.stroke();
            ctx.strokeStyle='rgba(255,255,255,.3)';
            ctx.beginPath(); ctx.moveTo(sx+3, sy+12); ctx.quadraticCurveTo(sx+7, sy+9, sx+12, sy+13); ctx.stroke();
            break;
          }
          case T.PINE: {
            ctx.fillStyle='rgba(0,0,0,.18)';
            ctx.fillRect(sx+4, sy, 2, px); ctx.fillRect(sx+10, sy, 2, px);
            ctx.fillStyle='rgba(255,255,255,.10)';
            ctx.fillRect(sx+7, sy, 2, px);
            break;
          }
          case T.RUIN_BRICK: case T.CITY_BRICK: case T.GOLD_BRICK: case T.CASTLE_BRICK: {
            // aparejo de ladrillos
            ctx.strokeStyle='rgba(0,0,0,.22)'; ctx.lineWidth=1;
            ctx.strokeRect(sx+.5, sy+.5, px-1, px-1);
            ctx.beginPath();
            ctx.moveTo(sx, sy+8); ctx.lineTo(sx+px, sy+8); ctx.stroke();
            ctx.beginPath();
            if ((tx+ty)%2===0){ ctx.moveTo(sx+8, sy); ctx.lineTo(sx+8, sy+8); }
            else { ctx.moveTo(sx+8, sy+8); ctx.lineTo(sx+8, sy+px); }
            ctx.stroke();
            if (t===T.GOLD_BRICK){ ctx.fillStyle='rgba(255,235,150,.25)'; ctx.fillRect(sx+2, sy+2, 4, 2); }
            if (t===T.CASTLE_BRICK){ ctx.fillStyle='rgba(255,255,255,.08)'; ctx.fillRect(sx+3, sy+3, 3, 2); }
            break;
          }
          case T.JUNGLE_TREE: {
            ctx.fillStyle='rgba(0,0,0,.20)';
            ctx.fillRect(sx+3, sy, 2, px); ctx.fillRect(sx+11, sy, 2, px);
            ctx.fillStyle='rgba(255,255,255,.12)'; // lianas del tronco
            ctx.fillRect(sx+6, sy+3, 1, 5); ctx.fillRect(sx+9, sy+8, 1, 6);
            break;
          }
          case T.VINE: {
            const sway = Math.sin(game.time*1.8 + tx*2)*2;
            ctx.strokeStyle='#3f8f34'; ctx.lineWidth=2;
            ctx.beginPath(); ctx.moveTo(sx+8, sy); ctx.quadraticCurveTo(sx+8+sway, sy+8, sx+8+sway*1.5, sy+px); ctx.stroke();
            ctx.fillStyle='#5ab848';
            ctx.beginPath(); ctx.ellipse(sx+6+sway, sy+6, 3, 2, .5, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(sx+10+sway, sy+11, 3, 2, -.4, 0, Math.PI*2); ctx.fill();
            break;
          }
          case T.SWAMP_TREE: {
            ctx.fillStyle='rgba(0,0,0,.18)';
            ctx.fillRect(sx+4, sy, 3, px); ctx.fillRect(sx+10, sy, 2, px);
            ctx.fillStyle='rgba(120,140,90,.4)'; // musgo
            ctx.fillRect(sx+2, sy+4, 3, 2); ctx.fillRect(sx+11, sy+9, 3, 2);
            break;
          }
          case T.PUDDLE: {
            const rip = Math.sin(game.time*2.4 + tx)*1.2;
            ctx.fillStyle='rgba(90,140,110,.75)';
            ctx.fillRect(sx, sy+6+rip, px, px-6-rip);
            ctx.fillStyle='rgba(200,230,210,.35)';
            ctx.fillRect(sx+3, sy+7+rip, 6, 1);
            ctx.fillStyle='rgba(90,140,110,.5)';
            ctx.beginPath(); ctx.ellipse(sx+8, sy+8, 2.5, 1.5, 0, 0, Math.PI*2); ctx.fill(); // burbuja
            break;
          }
        }

        // Sombreado de borde superior (dar volumen)
        if (d.solid && world.get(tx, ty-1)===T.AIR){
          ctx.fillStyle='rgba(255,255,255,.14)';
          ctx.fillRect(sx, sy, px, 2);
        }
        if (d.solid && world.get(tx, ty+1)===T.AIR){
          ctx.fillStyle='rgba(0,0,0,.22)';
          ctx.fillRect(sx, sy+px-2, px, 2);
        }

        // Grieta de minado
        if (mineKey === tx+','+ty && game.mineTile){
          const p = game.mineTile.progress;
          ctx.strokeStyle='rgba(20,15,10,.85)'; ctx.lineWidth = 1 + p*2;
          ctx.beginPath();
          ctx.moveTo(sx+3, sy+3); ctx.lineTo(sx+8, sy+8+p*4);
          ctx.lineTo(sx+13, sy+6);
          ctx.moveTo(sx+8, sy+8+p*4); ctx.lineTo(sx+5, sy+13);
          ctx.stroke();
        }
      }
    }
  }

  // ---------------- LUZ (oscuridad según bioma: lighting.ambient) ----------------
  drawLighting(ctx, world, cam, game){
    const biomeId = game.biome === 'caverna' ? 'caverna' : game.biome;
    const b = BIOMES[biomeId] || BIOMES.bosque;
    const ambient = b.lighting?.ambient ?? 0.9;
    // ¿Hay zonas subterráneas visibles?
    const x0 = Math.floor(cam.x/TILE), x1 = Math.ceil((cam.x+this.w)/TILE);
    const y0 = Math.floor(cam.y/TILE), y1 = Math.ceil((cam.y+this.h)/TILE);
    let undergroundVisible = false;
    const lights = [];
    for (let ty=y0; ty<=y1; ty++) for (let tx=x0; tx<=x1; tx++){
      if (world.isUnderground(tx,ty)){ undergroundVisible = true; }
      if (world.get(tx,ty)!==T.AIR && TILE_DEF[world.get(tx,ty)].light){
        lights.push({ x: tx*TILE+8, y: ty*TILE+8, r: 90 });
      }
    }
    // biomas oscuros (pantano, castillo, jefe) oscurecen también en superficie
    const darkBiome = ambient < 0.75;
    if (!undergroundVisible && !darkBiome) return;
    // intensidad: caverna usa ambient del bioma caverna; superficie oscura usa alpha reducido
    const base = undergroundVisible ? (1 - (BIOMES.caverna.lighting?.ambient ?? 0.45))
                                     : (1 - ambient) * 0.7;
    const dark = ctx.createLinearGradient(0,0,0,this.h);
    dark.addColorStop(0, `rgba(8,6,16,${(base*0.38).toFixed(2)})`);
    dark.addColorStop(1, `rgba(4,3,10,${(base*0.58).toFixed(2)})`);
    ctx.save();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.rect(0,0,this.w,this.h);
    for (const L of lights){
      const sx = L.x - cam.x, sy = L.y - cam.y;
      if (sx<-L.r || sx>this.w+L.r || sy<-L.r || sy>this.h+L.r) continue;
      ctx.moveTo(sx + L.r, sy);
      ctx.arc(sx, sy, L.r, 0, Math.PI*2, true);
    }
    ctx.fill('evenodd');
    // Resplandor cálido adicional sobre antorchas
    for (const L of lights){
      const sx = L.x - cam.x, sy = L.y - cam.y;
      if (sx<-L.r || sx>this.w+L.r || sy<-L.r || sy>this.h+L.r) continue;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, L.r*0.9);
      g.addColorStop(0, 'rgba(255,190,90,.18)');
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, L.r*0.9, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- CLIMA (partículas por bioma) ----------------
  // weatherFlakes: estado persistente de partículas (lo alimenta game.updateWeather)
  initWeather(){
    this.weatherFlakes = [];
  }
  // spawn según clima del bioma actual
  updateWeather(dt, biomeId){
    if (!this.weatherFlakes) this.initWeather();
    const b = BIOMES[biomeId];
    const w = b?.weather;
    if (!w || !w.type || w.type==='none' || w.type===null){
      this.weatherFlakes.length = 0;
      return;
    }
    // densidad → partículas en pantalla (máx 140)
    const target = Math.floor((w.density||0.2) * 140);
    while (this.weatherFlakes.length < target){
      this.weatherFlakes.push({
        x: Math.random()*this.w, y: -10 - Math.random()*40,
        vx: 0, vy: 0, seed: Math.random()*10, born: 0,
      });
    }
    if (this.weatherFlakes.length > target) this.weatherFlakes.length = target;
    const type = w.type;
    for (const f of this.weatherFlakes){
      f.born += dt;
      switch(type){
        case 'snow':  f.vy = 28 + f.seed*8; f.vx = Math.sin(f.born*1.5+f.seed)*14 - 8; break;
        case 'rain':  f.vy = 160 + f.seed*60; f.vx = -30; break;
        case 'leaves':f.vy = 18 + f.seed*6; f.vx = Math.sin(f.born+f.seed)*20 - 10; break;
        case 'sand':  f.vy = 6 + f.seed*4; f.vx = -90 - f.seed*70; break;
        case 'ash': case 'red_ash':
                      f.vy = 12 + f.seed*10; f.vx = Math.sin(f.born*.8+f.seed)*8 - 6; break;
        case 'petals':f.vy = 16 + f.seed*8; f.vx = Math.sin(f.born*1.8+f.seed)*16 - 8; break;
        case 'wind':  f.vy = 4 + f.seed*3; f.vx = -120 - f.seed*90; break;
        case 'fog':   f.vy = 2; f.vx = -10 - f.seed*8; break;
      }
      f.x += f.vx*dt; f.y += f.vy*dt;
      if (f.y > this.h+12 || f.x < -14 || f.x > this.w+14){
        f.x = Math.random()*this.w; f.y = -10;
        if (type==='sand'||type==='wind') f.x = this.w + 8;
      }
    }
  }
  drawWeather(ctx){
    if (!this.weatherFlakes || !this.weatherFlakes.length) return;
    const biome = this._weatherBiome;
    const b = BIOMES[biome];
    const w = b?.weather;
    if (!w) return;
    const type = w.type;
    for (const f of this.weatherFlakes){
      const a = 0.35 + Math.sin(f.born*2+f.seed)*0.15;
      switch(type){
        case 'snow':
          ctx.fillStyle=`rgba(255,255,255,${.7})`;
          ctx.beginPath(); ctx.arc(f.x, f.y, 1.2+f.seed*0.12, 0, Math.PI*2); ctx.fill();
          break;
        case 'rain':
          ctx.strokeStyle=`rgba(140,180,230,${a+.2})`; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x-2, f.y+7); ctx.stroke();
          break;
        case 'leaves':
          ctx.fillStyle = `rgba(${120+f.seed*10|0},${190+f.seed*8|0},80,${a})`;
          ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.born*2+f.seed);
          ctx.fillRect(-1.5,-2, 3, 4); ctx.restore();
          break;
        case 'sand':
          ctx.fillStyle=`rgba(220,190,130,${a})`;
          ctx.fillRect(f.x, f.y, 3, 1);
          break;
        case 'ash':
          ctx.fillStyle=`rgba(150,140,130,${a})`;
          ctx.fillRect(f.x, f.y, 1.5, 1.5);
          break;
        case 'red_ash':
          ctx.fillStyle=`rgba(255,80,110,${a})`;
          ctx.fillRect(f.x, f.y, 1.8, 1.8);
          break;
        case 'petals':
          ctx.fillStyle=`rgba(255,190,210,${a})`;
          ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.born*1.5+f.seed);
          ctx.beginPath(); ctx.ellipse(0,0, 2, 1.2, 0, 0, Math.PI*2); ctx.fill(); ctx.restore();
          break;
        case 'wind':
          ctx.strokeStyle=`rgba(200,210,230,${a*.5})`; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x+18, f.y+1); ctx.stroke();
          break;
        case 'fog':
          ctx.fillStyle=`rgba(180,190,170,${.05+f.seed*.03})`;
          ctx.beginPath(); ctx.ellipse(f.x, f.y, 40+f.seed*20, 14, 0, 0, Math.PI*2); ctx.fill();
          break;
      }
    }
  }

  // ---------------- VIBRANCIA (mundo vivo, no opaco) ----------------
  // 1) 'overlay' cálido muy suave → levanta brillo sin lavar el color
  // 2) 'saturation' +15% → colores más vivos (tiles, cielo, fauna)
  drawVibrance(ctx){
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'saturation';
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  // ---------------- RESPLANDOR DEL JUGADOR (linterna suave) ----------------
  drawPlayerGlow(ctx, cam, player, world, biomeId){
    const b = BIOMES[biomeId || 'caverna'];
    const under = world.isUnderground(player.x/TILE, player.y/TILE);
    const darkBiome = (b?.lighting?.ambient ?? 1) < 0.75;
    if (!under && !darkBiome) return;
    const strength = under ? 1 : (1 - (b?.lighting?.ambient ?? 1)) * 1.4;
    const sx = player.x - cam.x, sy = player.y - cam.y;
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
    g.addColorStop(0,`rgba(255,230,170,${.14*strength})`);
    g.addColorStop(1,'rgba(255,230,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 130, 0, Math.PI*2); ctx.fill();
    // reblanecer la oscuridad alrededor del jugador (agujero en la sombra)
    ctx.save();
    ctx.globalCompositeOperation='destination-out';
    const g2 = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    g2.addColorStop(0,`rgba(0,0,0,${.55*strength})`);
    g2.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(sx, sy, 110, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
}
