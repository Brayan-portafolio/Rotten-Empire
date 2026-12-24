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
  drawBackground(ctx, cam, biomeId, game){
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
      // ---- F4.5: cielo según hora del día ----
      const dayT = game ? game.dayTime : 0.25;   // 0-1: 0 amanecer · .25 mediodía · .5 atardecer · .75 medianoche
      const sky = this._daySky(b, dayT);
      const g = ctx.createLinearGradient(0,0,0,this.h);
      g.addColorStop(0, sky.top); g.addColorStop(1, sky.bot);
      ctx.fillStyle = g; ctx.fillRect(0,0,this.w,this.h);
      // ---- estrellas de noche (titilantes, deterministas) ----
      if (sky.nightAmt > 0.15) this._drawStars(ctx, cam, sky.nightAmt);
      // ---- nubes a la deriva (siempre, tintadas por la hora) ----
      this._drawClouds(ctx, cam, dayT, sky);
      // ---- sol y luna arqueándose por el cielo ----
      this._drawSunMoon(ctx, dayT, sky);
      // ---- F6: decoración del cielo (solo visual, no interaccionable) ----
      // de día: bandadas de aves cruzando; de noche: naves alienígenas alumbrando
      if (sky.nightAmt < 0.5) this._drawSkyBirds(ctx, cam, sky.nightAmt);
      else this._drawSkyUFOs(ctx, cam, sky.nightAmt);
      // 3 capas de parallax con siluetas por bioma
      const kind = this._bgKind(biomeId);
      ctx.fillStyle = this._tint(b.parallax[0], sky.nightAmt*0.55);
      this._parallaxShapes(ctx, cam, 0.08, 130, this.h*0.62, kind.far);
      ctx.fillStyle = this._tint(b.parallax[1], sky.nightAmt*0.55);
      this._parallaxShapes(ctx, cam, 0.18, 100, this.h*0.72, kind.mid);
      ctx.fillStyle = this._tint(b.parallax[2], sky.nightAmt*0.55);
      this._parallaxShapes(ctx, cam, 0.32, 70, this.h*0.84, kind.near);
      // F6.3: ambiente distintivo por bioma (luciérnagas, auroras, polvo…)
      this._drawAmbient(ctx, cam, biomeId, sky, game);
    }
  }

  // F6.3: decoración ambiental que da identidad a cada bioma mientras caminas
  _drawAmbient(ctx, cam, biomeId, sky, game){
    if (!this._ambT) this._ambT = 0;
    const t = this._ambT;
    const night = sky.nightAmt;
    const W = this.w, H = this.h;
    if (biomeId==='pantano' || biomeId==='jungla'){
      // LUCIÉRNAGAS: puntitos verdes flotando lento (más de noche)
      const n = biomeId==='pantano' ? 14 : 9;
      for (let i=0;i<n;i++){
        const sx = ((i*173.3 + t*(8+ (i%5)*3)) % (W+40)) - 20 - cam.x*0.15 % (W+40);
        const x = ((sx % (W+40)) + (W+40)) % (W+40) - 20;
        const y = H*0.45 + Math.sin(t*0.7 + i*1.9)*38 + Math.cos(t*0.23+i)*14;
        const pulse = 0.35 + 0.4*Math.max(0, Math.sin(t*2 + i*2.6));
        ctx.fillStyle = `rgba(180,255,120,${pulse*(0.4+night*0.6)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI*2); ctx.fill();
        if (pulse > 0.5){
          ctx.fillStyle = `rgba(180,255,120,${pulse*0.18})`;
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI*2); ctx.fill();
        }
      }
    } else if (biomeId==='nieve'){
      // AURORA: cintas de luz verde-violeta ondeando en el cielo nocturno
      if (night > 0.3){
        for (let band=0; band<2; band++){
          const grad = ctx.createLinearGradient(0, H*0.08, 0, H*0.34);
          const a = night * (0.16 + 0.05*Math.sin(t*0.5+band));
          grad.addColorStop(0, `rgba(110,255,170,0)`);
          grad.addColorStop(0.5, band ? `rgba(150,120,255,${a})` : `rgba(110,255,170,${a})`);
          grad.addColorStop(1, `rgba(110,255,170,0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, H*0.08);
          for (let x=0; x<=W; x+=24){
            ctx.lineTo(x, H*0.08 + Math.sin(x*0.008 + t*0.6 + band*2)*18 + band*16);
          }
          ctx.lineTo(W, H*0.36); ctx.lineTo(0, H*0.36);
          ctx.closePath(); ctx.fill();
        }
      }
    } else if (biomeId==='desierto'){
      // CALOR: bruma cálida sobre el horizonte + arena rodando
      const grad = ctx.createLinearGradient(0, H*0.55, 0, H*0.8);
      grad.addColorStop(0, 'rgba(255,190,90,0)');
      grad.addColorStop(1, `rgba(255,190,90,${0.10*(1-night*0.7)})`);
      ctx.fillStyle = grad; ctx.fillRect(0, H*0.55, W, H*0.25);
      for (let i=0;i<10;i++){
        const x = ((i*211 + t*(30+(i%4)*12)) % (W+30)) - 15;
        const y = H*0.86 + Math.sin(i)*8;
        ctx.fillStyle = `rgba(230,200,140,${0.25*(1-night*0.5)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI*2); ctx.fill();
      }
    } else if (biomeId==='bosque' || biomeId==='reino_natal'){
      // PÉTALOS/HOJAS suaves flotando cerca (a demás del viento global)
      for (let i=0;i<8;i++){
        const x = ((i*167 + t*(12+(i%3)*7)) % (W+20)) - 10;
        const y = H*0.3 + ((t*16 + i*97) % (H*0.5));
        ctx.fillStyle = biomeId==='bosque' ? 'rgba(150,220,120,.4)' : 'rgba(220,200,160,.35)';
        ctx.save(); ctx.translate(x, y); ctx.rotate(t*1.5 + i);
        ctx.fillRect(-2, -1, 4, 2); ctx.restore();
      }
    } else if (biomeId==='zona_jefe'){
      // CENIZA Y TIZONES flotando hacia arriba (tierra corrupta)
      for (let i=0;i<16;i++){
        const x = ((i*139 + Math.sin(t*0.4+i)*30) % (W+20)) - 10;
        const y = H - ((t*22 + i*71) % (H*0.9));
        const hot = (i%4===0);
        ctx.fillStyle = hot ? `rgba(255,120,60,${0.5})` : `rgba(120,100,110,${0.35})`;
        ctx.beginPath(); ctx.arc(x, y, hot?1.4:1, 0, Math.PI*2); ctx.fill();
      }
    } else if (biomeId==='reino_castillo'){
      // BANDERAS ondeando en lo alto (leales a nadie)
      for (let i=0;i<4;i++){
        const x = ((i*313 + 40) % W);
        const poleX = x - cam.x*0.1 % W;
        const px = ((poleX % W) + W) % W;
        const y = H*0.18;
        ctx.strokeStyle = 'rgba(60,60,80,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y+34); ctx.stroke();
        const wav = Math.sin(t*3 + i*2)*4;
        ctx.fillStyle = i%2 ? 'rgba(140,30,50,.75)' : 'rgba(40,60,120,.75)';
        ctx.beginPath();
        ctx.moveTo(px, y+2);
        ctx.quadraticCurveTo(px+13, y+6+wav, px+24, y+10+wav);
        ctx.lineTo(px+24, y+20+wav);
        ctx.quadraticCurveTo(px+13, y+16+wav, px, y+18);
        ctx.closePath(); ctx.fill();
      }
    } else if (biomeId==='ciudad_pobre' || biomeId==='ciudad_rica'){
      // HUMO de chimeneas + luces de ventanas parpadeando
      for (let i=0;i<6;i++){
        const x = ((i*197 + 60) % W) - cam.x*0.12 % W;
        const px = ((x % W) + W) % W;
        const baseY = H*0.34;
        for (let p=0;p<3;p++){
          const yy = baseY - p*16 - ((t*10+i*5)%16);
          const rr = 4 + p*3;
          ctx.fillStyle = `rgba(200,200,200,${0.22 - p*0.06})`;
          ctx.beginPath(); ctx.arc(px + Math.sin(t+p+i)*6, yy, rr, 0, Math.PI*2); ctx.fill();
        }
        if (night > 0.25 && (i + Math.floor(t*0.7)) % 3 !== 0){
          ctx.fillStyle = `rgba(255,200,90,${0.5*night})`;
          ctx.fillRect(px+4, H*0.42, 5, 6);
        }
      }
    } else if (biomeId==='montana'){
      // ÁGUILAS dando vueltas en las alturas
      for (let i=0;i<2;i++){
        const cx0 = W*0.3 + i*W*0.4;
        const x = cx0 + Math.cos(t*0.25+i*3)*90 - cam.x*0.06 % W;
        const y = H*0.16 + Math.sin(t*0.4+i*2)*22;
        const flap = Math.sin(t*6+i)*5;
        ctx.strokeStyle = 'rgba(50,45,55,.7)'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x-9, y-flap); ctx.lineTo(x, y); ctx.lineTo(x+9, y-flap);
        ctx.stroke();
      }
    }
    // caverna: POLVO/MOTAS flotando en la penumbra (se dibuja con el fondo oscuro)
    if (biomeId==='caverna'){
      for (let i=0;i<18;i++){
        const x = ((i*151 + Math.sin(t*0.2+i)*20) % W);
        const y = ((i*83 + t*7) % H);
        ctx.fillStyle = `rgba(180,170,200,${0.10 + 0.08*Math.sin(t+i)})`;
        ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI*2); ctx.fill();
      }
    }
    this._ambT = t + 0.016;   // avanza con cada frame pintado
  }

  // interpola color hex hacia azul-noche (amt 0-1)
  _tint(hex, amt){
    if (amt <= 0.01) return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = (n>>16)&255, gg = (n>>8)&255, bl = n&255;
    const r2 = Math.round(r*(1-amt) + 24*amt), g2 = Math.round(gg*(1-amt) + 28*amt), b2 = Math.round(bl*(1-amt) + 58*amt);
    return `rgb(${r2},${g2},${b2})`;
  }

  // cielo del bioma interpolado con la paleta de la hora
  _daySky(b, t){
    // puntos clave del cielo: amanecer cálido · día claro · atardecer naranja · noche azul oscuro
    const dawn  = { top:'#7a5a8a', bot:'#e8a86a' };   // 0.0
    const noon  = { top:'#7ec3e8', bot:'#cfe8f2' };   // 0.25
    const dusk  = { top:'#6a4a7a', bot:'#e88a4a' };   // 0.5
    const night = { top:'#0a0e24', bot:'#1a2242' };   // 0.75
    // interpolación circular por tramos
    let a, c, k;
    if (t < 0.25)      { a=dawn;  c=noon;  k=t/0.25; }
    else if (t < 0.5)  { a=noon;  c=dusk;  k=(t-0.25)/0.25; }
    else if (t < 0.75) { a=dusk;  c=night; k=(t-0.5)/0.25; }
    else               { a=night; c=dawn;  k=(t-0.75)/0.25; }
    const mix = (h1, h2, kk)=>{
      const p1 = parseInt(h1.slice(1),16), p2 = parseInt(h2.slice(1),16);
      const r = Math.round(((p1>>16)&255)*(1-kk) + ((p2>>16)&255)*kk);
      const g = Math.round(((p1>>8)&255)*(1-kk) + ((p2>>8)&255)*kk);
      const bl = Math.round((p1&255)*(1-kk) + (p2&255)*kk);
      return `rgb(${r},${g},${bl})`;
    };
    // nocheAmount: 0 de día, 1 de noche plena
    const nightAmt = t < 0.42 ? 0 : t < 0.58 ? (t-0.42)/0.16 : t < 0.92 ? 1 : 1-(t-0.92)/0.08;
    // el cielo base del bioma manda de día; la paleta de hora se mezcla
    const dayMix = 1 - nightAmt;
    const top = nightAmt > 0.5 ? mix(a.top, c.top, k) : mix(mix(a.top,c.top,k), b.tiles.skyTop, 0.5*dayMix);
    const bot = nightAmt > 0.5 ? mix(a.bot, c.bot, k) : mix(mix(a.bot,c.bot,k), b.tiles.skyBot, 0.5*dayMix);
    return { top, bot, nightAmt };
  }

  // estrellas fijas en el cielo-mundo (parallax 0.05), titilan
  _drawStars(ctx, cam, nightAmt){
    if (!this._stars) this._stars = Array.from({length:160}, (_,i)=>{
      const r1 = Math.abs(Math.sin(i*127.1)*43758.55) % 1;
      const r2 = Math.abs(Math.sin(i*311.7)*12578.14) % 1;
      const r3 = Math.abs(Math.sin(i*74.7)*9387.13) % 1;
      // algunas con tono cálido o azulado para variedad
      const tone = r3 > 0.8 ? [255,240,200] : r3 < 0.15 ? [200,220,255] : [255,255,240];
      return { x: r1*3000, y: r2*(this.h*0.6), s: 0.5+r3*1.8, tw: r3*6.28, tone };
    });
    ctx.save();
    for (const s of this._stars){
      const sx = ((s.x - cam.x*0.05) % 3000 + 3000) % 3000;
      if (sx > this.w + 4) continue;
      const twinkle = 0.55 + 0.45*Math.sin(this._starT*1.8 + s.tw);
      const [tr,tg,tb] = s.tone;
      ctx.fillStyle = `rgba(${tr},${tg},${tb},${(nightAmt*twinkle).toFixed(2)})`;
      ctx.fillRect(sx, s.y, s.s, s.s);
      // alguna estrella grande con destello
      if (s.s > 1.8 && twinkle > 0.9){
        ctx.fillStyle = `rgba(${tr},${tg},${tb},${(nightAmt*0.35).toFixed(2)})`;
        ctx.fillRect(sx-1.5, s.y+s.s/2-0.5, s.s+3, 1);
        ctx.fillRect(sx+s.s/2-0.5, s.y-1.5, 1, s.s+3);
      }
    }
    ctx.restore();
  }

  // nubes suaves a la deriva (2 capas de parallax, deterministas)
  _drawClouds(ctx, cam, dayT, sky){
    if (!this._clouds){
      this._clouds = Array.from({length:18}, (_,i)=>{
        const r1 = Math.abs(Math.sin(i*91.7)*83758.47) % 1;
        const r2 = Math.abs(Math.sin(i*47.3)*23074.63) % 1;
        const r3 = Math.abs(Math.sin(i*13.9)*91236.71) % 1;
        return { x: r1*4000, y: 16 + r2*this.h*0.34, w: 120+r3*160, h: 26+r3*20, v: 4+r3*6, p: 0.03+r3*0.05 };
      });
    }
    const dayLight = 1 - sky.nightAmt;
    for (const c of this._clouds){
      const wx = ((c.x + this._cloudT * c.v - cam.x*c.p) % 4200 + 4200) % 4200 - 100;
      if (wx > this.w + 200 || wx + c.w < -100) continue;
      const alpha = (0.45 + dayLight*0.50).toFixed(2);
      // cuerpo de la nube: 3 elipses
      ctx.fillStyle = sky.nightAmt > 0.5
        ? `rgba(40,48,80,${alpha})`
        : `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(wx+c.w*0.3, c.y, c.w*0.32, c.h*0.55, 0, 0, Math.PI*2);
      ctx.ellipse(wx+c.w*0.62, c.y-c.h*0.18, c.w*0.28, c.h*0.5, 0, 0, Math.PI*2);
      ctx.ellipse(wx+c.w*0.85, c.y+2, c.w*0.2, c.h*0.4, 0, 0, Math.PI*2);
      ctx.fill();
      // sombra inferior
      ctx.fillStyle = sky.nightAmt > 0.5
        ? `rgba(24,30,56,${(dayLight*0.25).toFixed(2)})`
        : `rgba(180,200,225,${(0.30+dayLight*0.15).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(wx+c.w*0.5, c.y+c.h*0.38, c.w*0.36, c.h*0.22, 0, 0, Math.PI*2);
      ctx.fill();
    }
  }

  // sol y luna: arco este→oeste (sol de día, luna de noche)
  _drawSunMoon(ctx, dayT, sky){
    const isDay = dayT < 0.5;
    // fase 0-1 dentro de su mitad del ciclo
    const ph = isDay ? dayT/0.5 : (dayT-0.5)/0.5;
    // arco: sale por la izquierda, cenit arriba, se pone a la derecha
    const arcX = this.w * (0.08 + ph*0.84);
    const arcY = this.h*0.42 - Math.sin(ph*Math.PI) * this.h*0.34;
    ctx.save();
    if (isDay){
      // halo cálido
      const halo = ctx.createRadialGradient(arcX, arcY, 8, arcX, arcY, 85);
      halo.addColorStop(0, 'rgba(255,238,170,.55)');
      halo.addColorStop(1, 'rgba(255,238,170,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(arcX, arcY, 85, 0, Math.PI*2); ctx.fill();
      // disco (más naranja al amanecer/atardecer)
      const warm = ph < 0.12 || ph > 0.88;
      ctx.fillStyle = warm ? '#ffb04a' : '#fff4c8';
      ctx.beginPath(); ctx.arc(arcX, arcY, 30, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = warm ? '#ffd76a' : '#ffefa0';
      ctx.beginPath(); ctx.arc(arcX-6, arcY-6, 22, 0, Math.PI*2); ctx.fill();
    } else {
      // luna con cráteres y halo frío
      const halo = ctx.createRadialGradient(arcX, arcY, 6, arcX, arcY, 70);
      halo.addColorStop(0, 'rgba(200,220,255,.35)');
      halo.addColorStop(1, 'rgba(200,220,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(arcX, arcY, 70, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#e8ecf8';
      ctx.beginPath(); ctx.arc(arcX, arcY, 24, 0, Math.PI*2); ctx.fill();
      // sombra creciente según fase
      ctx.fillStyle = sky.top;
      ctx.beginPath(); ctx.arc(arcX+9, arcY-4, 21, 0, Math.PI*2); ctx.fill();
      // cráteres
      ctx.fillStyle = 'rgba(160,170,190,.5)';
      ctx.beginPath(); ctx.arc(arcX-8, arcY+5, 4, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(arcX-2, arcY+11, 2.5, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- F6: AVES decorativas (solo visual, no atacables) ----------------
  // Bandadas deterministas en "V" cruzando el cielo de día, con aleteo suave
  _drawSkyBirds(ctx, cam, nightAmt){
    if (!this._birdT) this._birdT = 0;
    const T = this._birdT;
    // 3 bandadas con velocidad/altura/intervalo distintos; ciclo determinista
    for (let f=0; f<3; f++){
      const speed = 26 + f*7;                    // px/s mundo-cielo
      const period = 46 + f*13;                  // s entre pasadas
      const phase = (T/period + f*0.37) % 1;     // 0-1 progreso de la pasada
      if (phase > 0.62) continue;                // descanso fuera de pantalla
      const dir = f%2===0 ? 1 : -1;               // unas van a la izquierda
      const baseX = dir===1 ? -140 + phase/0.62*(this.w+280)
                            : this.w+140 - phase/0.62*(this.w+280);
      const baseY = this.h*(0.10 + f*0.055) + Math.sin(T*0.7 + f)*6;
      const n = 4 + (f%3);                        // aves por bandada
      const alpha = (0.55 + 0.35*(1-nightAmt)).toFixed(2);
      ctx.save();
      ctx.strokeStyle = `rgba(40,34,28,${alpha})`;
      ctx.fillStyle = `rgba(40,34,28,${alpha})`;
      ctx.lineWidth = 1.6;
      for (let i=0; i<n; i++){
        // formación en V: el líder delante, el resto escalonados atrás
        const off = Math.floor((i+1)/2) * (dir===1 ? 14 : -14);
        const side = i%2===0 ? 1 : -1;
        const bx = baseX - off*dir;
        const by = baseY + Math.floor((i+1)/2) * 9 * side;
        // aleteo: las "alas" suben y bajan con distinto ritmo por ave
        const flap = Math.sin(T*7 + i*1.7);
        const wing = 4 + flap*3;                  // apertura del ala
        ctx.beginPath();
        ctx.moveTo(bx - 6, by - wing);
        ctx.quadraticCurveTo(bx - 2, by, bx, by);
        ctx.quadraticCurveTo(bx + 2, by, bx + 6, by - wing);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------------- F6: NAVES ALIENÍGENAS de noche (solo visual) ----------------
  // Platillos con luces que patrullan el cielo nocturno alumbrando hacia abajo
  _drawSkyUFOs(ctx, cam, nightAmt){
    if (!this._ufoT) this._ufoT = 0;
    const T = this._ufoT;
    for (let u=0; u<2; u++){
      const period = 38 + u*17;                  // s por cruzar la pantalla
      const phase = (T/period + u*0.53) % 1;
      if (phase > 0.55) continue;                // la nave "despega" y no se ve
      const dir = u===0 ? 1 : -1;
      const x = dir===1 ? -180 + phase/0.55*(this.w+360)
                        : this.w+180 - phase/0.55*(this.w+360);
      const y = this.h*(0.10 + u*0.09) + Math.sin(T*0.9 + u*2)*10;  // bamboleo
      const bob = Math.sin(T*2.2 + u)*2;          // vibración fina
      const sy = y + bob;
      ctx.save();
      // haz de luz hacia abajo (alumbra el cielo nocturno)
      const beam = ctx.createLinearGradient(x, sy, x, sy+120);
      beam.addColorStop(0, `rgba(120,220,255,${(0.30*nightAmt).toFixed(2)})`);
      beam.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x-7, sy+6); ctx.lineTo(x+7, sy+6);
      ctx.lineTo(x+34, sy+120); ctx.lineTo(x-34, sy+120);
      ctx.closePath(); ctx.fill();
      // cúpula
      const dome = `rgba(150,230,255,${(0.75*nightAmt+0.1).toFixed(2)})`;
      ctx.fillStyle = dome;
      ctx.beginPath(); ctx.arc(x, sy-1, 7, Math.PI, 0); ctx.fill();
      // platillo
      ctx.fillStyle = `rgba(90,110,140,${(0.9*nightAmt+0.15).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(x, sy+4, 17, 4.5, 0, 0, Math.PI*2); ctx.fill();
      // luces parpadeantes alrededor (rotan)
      for (let i=0; i<5; i++){
        const ang = T*3 + i*(Math.PI*2/5);
        const lx = x + Math.cos(ang)*13;
        const on = Math.sin(T*6 + i*1.3) > 0.2 ? 1 : 0.25;
        ctx.fillStyle = i%2===0
          ? `rgba(255,120,170,${(on*nightAmt).toFixed(2)})`
          : `rgba(140,255,190,${(on*nightAmt).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(lx, sy+4, 1.8, 0, Math.PI*2); ctx.fill();
      }
      ctx.restore();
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
            // F6: la copa se mece con el viento (desplazamiento vertical sutil,
            // más fuerte en ráfagas; ondulación por columna para ondas visibles)
            const wv = game.renderer.wind();
            const sway = Math.sin(game.time*1.6 + tx*0.8) * wv * 2.6
                       + game.renderer.windGust() * Math.sin(game.time*3 + tx) * 2;
            ctx.fillStyle = 'rgba(0,0,0,.12)';
            ctx.fillRect(sx+2, sy+2+sway*0.4, 4, 4); ctx.fillRect(sx+9, sy+8+sway*0.4, 4, 4);
            ctx.fillStyle='rgba(120,200,90,.35)';
            ctx.fillRect(sx+8, sy+1+sway, 4, 3);
            ctx.fillStyle='rgba(80,170,70,.30)';
            ctx.fillRect(sx+3, sy+10+sway*0.7, 4, 3);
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
          // --- F6.3: muebles para casas ---
          case T.CHAIR: {
            const c = '#a8794a', d = '#8a5f38';
            ctx.fillStyle=d; ctx.fillRect(sx+11, sy+4, 2, 10);              // respaldo
            ctx.fillStyle=c; ctx.fillRect(sx+3, sy+8, 9, 3);                // asiento
            ctx.fillStyle=d; ctx.fillRect(sx+4, sy+11, 2, 4); ctx.fillRect(sx+9, sy+11, 2, 4); // patas
            break;
          }
          case T.PAINTING: {
            ctx.fillStyle='#c8a05a'; ctx.fillRect(sx+2, sy+3, 12, 10);      // marco
            ctx.fillStyle='#7ab0d8'; ctx.fillRect(sx+3.5, sy+4.5, 9, 7);    // lienzo
            ctx.fillStyle='#4a9c3a'; ctx.fillRect(sx+3.5, sy+8, 9, 3.5);    // colina
            ctx.fillStyle='#ffd76a'; ctx.beginPath(); ctx.arc(sx+11, sy+6, 1.4, 0, Math.PI*2); ctx.fill(); // sol
            break;
          }
          case T.CANDELABRUM: {
            ctx.strokeStyle='#b08a30'; ctx.lineWidth=1.6;
            ctx.beginPath(); ctx.moveTo(sx+8, sy+15); ctx.lineTo(sx+8, sy+7); ctx.stroke(); // asta
            ctx.beginPath(); ctx.moveTo(sx+4, sy+15); ctx.lineTo(sx+12, sy+15); ctx.stroke();// base
            const fl = Math.sin(game.time*9+tx)*0.7;
            ctx.fillStyle='#ffca55';
            ctx.beginPath(); ctx.ellipse(sx+8, sy+4.5+fl*.4, 1.6, 2.4+fl*.5, 0, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle='rgba(255,200,80,.25)';
            ctx.beginPath(); ctx.arc(sx+8, sy+5, 5, 0, Math.PI*2); ctx.fill();
            break;
          }
          case T.HOUSE_WALL: {
            ctx.fillStyle='#d8c8a8'; ctx.fillRect(sx, sy, px, px);
            ctx.fillStyle='#c8b48c';                                  // vigas de adobe
            ctx.fillRect(sx, sy, px, 2); ctx.fillRect(sx, sy+px-2, px, 2);
            ctx.fillRect(sx, sy, 2, px); ctx.fillRect(sx+px-2, sy, 2, px);
            ctx.fillRect(sx+px/2-1, sy, 2, px);
            break;
          }
          case T.CHEST: {
            ctx.fillStyle='#8a5f38'; ctx.fillRect(sx+2, sy+5, 12, 9);      // cuerpo
            ctx.fillStyle='#b8894a'; ctx.fillRect(sx+2, sy+5, 12, 4);      // tapa
            ctx.fillStyle='#e8c060'; ctx.fillRect(sx+7, sy+8, 2, 3);       // cerradura
            ctx.strokeStyle='#6a4a28'; ctx.lineWidth=1;
            ctx.strokeRect(sx+2.5, sy+5.5, 11, 8);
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
          case T.WATER: {
            // F6.2: agua viva — la altura del rectángulo = nivel del fluido (1-8)
            const lvl = Math.min(8, world.fluid ? world.fluid[world.idx(tx,ty)] || 8 : 8);
            const hpx = (lvl/8) * px;
            const rip = Math.sin(game.time*3 + tx*1.3 + ty)*1.1;
            const top = sy + px - hpx + rip*0.5;
            const grad = ctx.createLinearGradient(sx, top, sx, sy+px);
            grad.addColorStop(0, 'rgba(120,190,240,.62)');
            grad.addColorStop(1, 'rgba(30,90,170,.72)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx, top, px, sy+px-top);
            // brillo en la superficie
            ctx.fillStyle = 'rgba(220,245,255,.4)';
            ctx.fillRect(sx, top, px, 1.4);
            // burbujas ocasionales
            if (((tx*7 + ty*13 + Math.floor(game.time*2)) % 11) === 0){
              ctx.fillStyle='rgba(255,255,255,.35)';
              ctx.beginPath(); ctx.arc(sx+4+((tx*3)%8), sy+px-3, 1, 0, Math.PI*2); ctx.fill();
            }
            break;
          }
          case T.WATERFALL: {
            // F4.5: cascada animada — columnas de agua cayendo
            const flow = (game.time*90 + tx*23) % 16;
            const grad = ctx.createLinearGradient(sx, sy, sx, sy+px);
            grad.addColorStop(0, 'rgba(140,200,235,.55)');
            grad.addColorStop(1, 'rgba(100,170,215,.75)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx+2, sy, px-4, px);
            // vetas de espuma descendentes
            ctx.fillStyle = 'rgba(230,248,255,.65)';
            const fx = (tx*31) % 3 === 0 ? 4 : (tx*17) % 3 === 0 ? 9 : 6;
            ctx.fillRect(sx+fx, sy + flow, 2, 5);
            ctx.fillRect(sx+px-3-fx, sy + ((flow+8)%16), 2, 4);
            break;
          }
          case T.BOSS_ALTAR: {
            // F5: altar de invocación — runa circular con ojo central que late
            const pulse = 0.5 + 0.5*Math.sin(game.time*3 + tx);
            // base de piedra
            ctx.fillStyle = '#4a4458';
            ctx.fillRect(sx+2, sy+10, px-4, px-10);
            ctx.fillStyle = '#5a5470';
            ctx.fillRect(sx+3, sy+8, px-6, 3);
            // runa circular brillante
            ctx.strokeStyle = `rgba(200,160,255,${(0.45+pulse*0.4).toFixed(2)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(sx+px/2, sy+5, 5.5, 0, Math.PI*2); ctx.stroke();
            ctx.beginPath(); ctx.arc(sx+px/2, sy+5, 3.2, 0, Math.PI*2); ctx.stroke();
            // ojo central
            ctx.fillStyle = `rgba(255,${Math.round(120+pulse*80)},255,${(0.6+pulse*0.4).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(sx+px/2, sy+5, 1.8+pulse*1.2, 0, Math.PI*2); ctx.fill();
            // chispas ascendentes
            if ((game.time*8 + tx*7) % 4 < 1){
              ctx.fillStyle = 'rgba(200,160,255,.5)';
              ctx.fillRect(sx+px/2-1, sy-6, 2, 2);
            }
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
    let ambient = b.lighting?.ambient ?? 0.9;
    // F6: de noche en superficie la oscuridad es SUAVE y azulada (no mancha negra):
    // se ve el mundo como "a la luz de la luna" — la laguna y el terreno siguen
    // distinguiéndose. Antes: ambient*(1-0.55) = velo casi negro.
    const nightAmt = game._nightAmt || 0;
    const onSurface = !world.isUnderground(Math.floor((cam.x+this.w/2)/TILE), Math.floor((cam.y+this.h*0.3)/TILE));
    if (onSurface && biomeId !== 'caverna') ambient = ambient * (1 - nightAmt*0.28);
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
    // QOL: de DÍA en superficie la pantalla va completamente iluminada —
    // sin gradiente oscuro ni siquiera con cuevas visibles al pie de pantalla.
    // (Las cuevas conservan su oscuridad propia al ENTRAR en ellas.)
    if (onSurface && nightAmt < 0.05) return;
    if (!undergroundVisible && !darkBiome && nightAmt < 0.05) return;
    // intensidad: caverna usa ambient del bioma caverna; superficie oscura usa alpha reducido
    const base = undergroundVisible ? (1 - (BIOMES.caverna.lighting?.ambient ?? 0.45))
                                     : (1 - ambient) * 0.7;
    // F4.5: en superficie, la oscuridad (cuevas visibles abajo o noche) no debe
    // oscurecer el cielo: gradiente que empieza en el nivel del suelo visible
    let gradTop = 0;
    if (biomeId !== 'caverna' && onSurface){
      // nivel de superficie medio de la pantalla (en píxeles de canvas)
      const midX = Math.floor((cam.x + this.w/2)/TILE);
      const sY = (world.surfaceY(clamp(midX, 0, world.w-1)) * TILE) - cam.y - this.h*0.25;
      gradTop = Math.max(0, Math.min(this.h*0.55, sY));
    }
    // F6: gradiente NOCTURNO azul-luna en superficie (antes negro casi opaco);
    // bajo tierra se mantiene la penumbra profunda clásica
    const nightSurface = onSurface && biomeId !== 'caverna' && nightAmt > 0.05;
    const dark = ctx.createLinearGradient(0,gradTop,0,this.h);
    if (nightSurface){
      dark.addColorStop(0, `rgba(16,24,58,${(base*0.55).toFixed(2)})`);
      dark.addColorStop(1, `rgba(10,16,44,${(base*0.75).toFixed(2)})`);
    } else {
      dark.addColorStop(0, `rgba(8,6,16,${(base*0.38).toFixed(2)})`);
      dark.addColorStop(1, `rgba(4,3,10,${(base*0.58).toFixed(2)})`);
    }
    ctx.save();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.rect(0,gradTop,this.w,this.h-gradTop);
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
  // F6: viento global compartido (-1..1) — árboles, hojas y pelaje lo consultan
  wind(){ return this._windVal || 0; }
  windGust(){ return this._windGust || 0; }
  // hojas sueltas que el viento arrastra por la pantalla (independiente del clima)
  _updateWindLeaves(dt){
    if (!this._leaves) this._leaves = [];
    const wv = this.wind();
    // mantener ~10 hojas en pantalla; nacen de bordes/copas
    while (this._leaves.length < 10){
      const fromTop = Math.random() < 0.5;
      this._leaves.push({
        x: fromTop ? Math.random()*this.w : (wv >= 0 ? -12 : this.w+12),
        y: fromTop ? -12 : Math.random()*this.h*0.8,
        seed: Math.random()*10, spin: Math.random()*Math.PI*2,
        hue: 20 + Math.random()*60,      // verdes a ocre
        size: 2.5 + Math.random()*2,
      });
    }
    for (const l of this._leaves){
      const flutter = Math.sin((this._windT||0)*3 + l.seed*2);
      l.x += (wv * (46 + Math.abs(this.windGust())*80) + flutter*14) * dt;
      l.y += (16 + Math.sin(l.seed)*8 + flutter*10) * dt;
      l.spin += (2 + Math.abs(wv)*4) * dt;
      if (l.y > this.h+14 || l.x < -16 || l.x > this.w+16){
        l.x = wv >= 0 ? -12 : this.w+12;
        l.y = Math.random()*this.h*0.6;
        l.seed = Math.random()*10;
      }
    }
  }
  drawWindLeaves(ctx, cam){
    if (!this._leaves) return;
    ctx.save();
    for (const l of this._leaves){
      const a = 0.55 + 0.25*Math.sin(l.spin);
      ctx.fillStyle = `hsla(${l.hue|0}, 55%, 45%, ${a.toFixed(2)})`;
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.spin);
      ctx.beginPath();
      ctx.ellipse(0, 0, l.size, l.size*0.55, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  initWeather(){
    this.weatherFlakes = [];
  }
  // spawn según clima del bioma actual
  updateWeather(dt, biomeId){
    if (!this.weatherFlakes) this.initWeather();
    this._starT = (this._starT||0) + dt;    // F4.5: titilado de estrellas
    this._cloudT = (this._cloudT||0) + dt;  // F4.5: deriva de nubes
    this._birdT = (this._birdT||0) + dt;   // F6: aleteo/pasadas de aves
    this._ufoT  = (this._ufoT||0) + dt;    // F6: patrulla de naves alienígenas
    // F6: VIENTO GLOBAL — ráfagas suaves con olas: base + 2 olas periódicas.
    // wind() devuelve -1..1; lo usan árboles, hojas y pelaje para ondear.
    this._windT = (this._windT||0) + dt;
    const t = this._windT;
    this._windBase = Math.sin(t*0.13) * 0.4 + Math.sin(t*0.31+1.7) * 0.25;
    // ráfaga: pico suave cada ~9 s con duración corta
    const gustPhase = (t % 9) / 9;
    const gust = Math.exp(-Math.pow((gustPhase-0.5)*6, 2)) * (0.8 + 0.2*Math.sin(t*2.1));
    this._windGust = gust * (Math.sin(t*0.07) > 0 ? 1 : -1);
    this._windVal = Math.max(-1, Math.min(1, this._windBase + this._windGust*0.9));
    // hojas sueltas arrastradas por el viento (siempre hay unas pocas en pantalla)
    this._updateWindLeaves(dt);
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
