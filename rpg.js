// ============================================================
// ROTTEN EMPIRE — Fase 4 · rpg.js
// Sistemas narrativos: diálogos con condiciones, misiones,
// reputación por facción, recuerdos y estructura de actos.
// Data en historia.js; efectos los aplica el juego (main.js)
// a través de un handler único → testeable en Node puro.
// ============================================================
import { FACTIONS, REP_TIERS, NPCS, DIALOGUES, QUESTS, MEMORIES, STORY } from './historia.js';

// ¿Se cumple una condición { flags, level, items, quests, rep } contra el estado?
export function checkCondition(cond, state){
  if (!cond) return true;
  if (cond.flags){
    for (const [k, v] of Object.entries(cond.flags)){
      const val = state.flags[k];
      if (v && typeof v === 'object' && 'not' in v){
        if (!!val === !!v.not) return false;
      } else if (!!val !== !!v) return false;
    }
  }
  if (cond.level?.min !== undefined && (state.level||1) < cond.level.min) return false;
  if (cond.items){
    for (const [k, v] of Object.entries(cond.items)){
      if ((state.inventory?.[k] || 0) < (v.min ?? 1)) return false;
    }
  }
  if (cond.quests){
    for (const [k, v] of Object.entries(cond.quests)){
      if (v === 'active' && !state.quests?.active?.[k]) return false;
      if (v === 'completed' && !state.quests?.completed?.[k]) return false;
    }
  }
  if (cond.rep){
    for (const [k, v] of Object.entries(cond.rep)){
      const rep = state.reputation?.[k] || 0;
      if (v.min !== undefined && rep < v.min) return false;
      if (v.max !== undefined && rep > v.max) return false;
    }
  }
  return true;
}

// ---------------- DIÁLOGOS ----------------
export class DialogueSystem {
  constructor(effectsHandler){
    this.effects = effectsHandler;   // (effects, state) => void, lo aplica el juego
    this.current = null;             // nodo activo
    this.currentNpc = null;
    this.isOpen = false;
  }

  /** Inicia en la raíz del NPC o en un override (ej. 'verr_carta') */
  start(npcId, state, rootIdOverride = null){
    const npc = NPCS[npcId];
    if (!npc) return false;
    let node = null;
    if (rootIdOverride){
      node = DIALOGUES[rootIdOverride];
    } else {
      // probar raíz y raíces alternativas EN ORDEN: la 1ª cuya condición pase
      const roots = [npc.dialogueRoot, ...(npc.altRoots||[])];
      for (const rid of roots){
        const n = DIALOGUES[rid];
        if (n && checkCondition(n.condition, state)){ node = n; break; }
      }
    }
    if (!node) return false;
    this.currentNpc = npc;
    this.isOpen = true;
    this._enter(node, state);
    return true;
  }

  /** Entra a un nodo: aplica effects y sigue linealmente si no hay options */
  _enter(node, state){
    this.current = node;
    if (node.effects) this.effects(node.effects, state);
    if (node.openShop){                       // nodo-tienda (ej. tobias_shop)
      this.effects({ openShop: node.openShop }, state);
      this.isOpen = false;
      return;
    }
    if (node.options?.length) return;      // el jugador elige
    if (node.end) return;                   // queda abierto hasta que el jugador cierre
    if (node.next){
      const next = DIALOGUES[node.next];
      if (next) this._enter(next, state);
    }
  }

  /** Opciones del nodo actual visibles según condición */
  availableOptions(state){
    if (!this.current?.options) return [];
    return this.current.options
      .map((opt, i)=>({ opt, i }))
      .filter(({opt}) => checkCondition(opt.condition, state))
      .map(({opt, i})=>({ ...opt, i }));
  }

  /** Elige la opción i (índice en el array original) */
  choose(index, state){
    if (!this.current?.options) return 'next';
    const opt = this.current.options[index];
    if (!opt) return 'next';
    if (opt.effects) this.effects(opt.effects, state);
    if (opt.openShop){
      this.effects({ openShop: opt.openShop }, state);
      this.isOpen = false;
      return 'shop';
    }
    if (opt.end !== undefined && opt.end){ this.isOpen = false; return 'end'; }
    if (opt.next){
      const node = DIALOGUES[opt.next];
      if (node){ this._enter(node, state); return this.isOpen ? 'next' : 'end'; }
    }
    this.isOpen = false;
    return 'end';
  }

  close(){ this.isOpen = false; this.current = null; this.currentNpc = null; }
}

// ---------------- MISIONES ----------------
export class QuestSystem {
  constructor(){
    this.active = {};      // id → { progress: { objId: n } }
    this.completed = {};   // id → true
  }

  give(questId, state){
    if (this.active[questId] || this.completed[questId]) return false;
    const q = QUESTS[questId];
    if (!q) return false;
    if (q.unlockLevel && (state?.level||1) < q.unlockLevel) return false;
    this.active[questId] = { progress: Object.fromEntries(q.objectives.map(o=>[o.id, 0])) };
    return true;
  }

  /**Evento del juego: (type, payload, state). Devuelve lista de cambios {qid, objId, now, target} */
  onEvent(type, payload, state){
    const changes = [];
    for (const [qid, qState] of Object.entries(this.active)){
      const def = QUESTS[qid];
      if (!def) continue;
      for (const obj of def.objectives){
        if (this._matches(obj, type, payload, state)){
          const target = obj.amount || 1;
          const now = Math.min(target, (qState.progress[obj.id]||0) + (payload.amount||1));
          if (now > (qState.progress[obj.id]||0)){
            qState.progress[obj.id] = now;
            changes.push({ qid, objId: obj.id, now, target, text: obj.text });
          }
        }
      }
      if (this.isComplete(qid)) this.complete(qid, state, changes);
    }
    return changes;
  }

  _matches(obj, type, payload){
    switch (obj.type){
      case 'collect':  return type==='item_collected' && payload.id===obj.target;
      case 'craft':    return type==='item_crafted'   && payload.id===obj.target;
      case 'talk':     return type==='npc_talked'     && payload.id===obj.target;
      case 'visit':    return type==='biome_visited'  && payload.id===obj.target;
      case 'kill':     return type==='enemy_killed'   && payload.id===obj.target;
      case 'pet':      return type==='critter_petted' && payload.id===obj.target;
      default:         return false;
    }
  }

  isComplete(qid){
    const def = QUESTS[qid], st = this.active[qid];
    if (!def || !st) return false;
    return def.objectives.every(o=>(st.progress[o.id]||0) >= (o.amount||1));
  }

  complete(qid, state, changes){
    const def = QUESTS[qid];
    delete this.active[qid];
    this.completed[qid] = true;
    // Las misiones de "entrega" consumen los objetos al completar
    if (def.consumes){
      for (const it of def.consumes) state.takeItem?.(it.key, it.qty);
    }
    // Recompensas (las aplica el juego vía handlers opcionales de state)
    if (def.rewards){
      const r = def.rewards;
      if (r.xp)     state.giveXp?.(r.xp);
      if (r.coins)  state.giveCoins?.(r.coins);
      if (r.items)  r.items.forEach(it => state.giveItem?.(it.key, it.qty));
      if (r.flags)  Object.assign(state.flags, r.flags);
      if (r.addRep) for (const [f,v] of Object.entries(r.addRep)) state.addRep?.(f, v);
      if (r.playMemory) state.playMemory?.(r.playMemory);
    }
    if (def.next) this.give(def.next, state);
    changes?.push({ qid, completed: true, title: def.title, rewards: def.rewards });
  }

  /** Lista activa con definición + progreso, mains primero */
  activeList(){
    return Object.entries(this.active)
      .map(([id, st])=>({ ...QUESTS[id], qid: id, progress: st.progress }))
      .sort((a,b)=>(a.type==='main' ? -1 : 1) - (b.type==='main' ? -1 : 1));
  }
}

// ---------------- REPUTACIÓN ----------------
export class ReputationSystem {
  constructor(saved){
    this.rep = {};
    for (const [id, f] of Object.entries(FACTIONS)) this.rep[id] = saved?.[id] ?? f.startRep;
  }
  add(factionId, amount){
    if (!(factionId in this.rep)) return;
    this.rep[factionId] = Math.max(-100, Math.min(100, this.rep[factionId] + amount));
  }
  get(factionId){ return this.rep[factionId] || 0; }
  tier(factionId){
    const v = this.get(factionId);
    for (let i = REP_TIERS.length-1; i >= 0; i--)
      if (v >= REP_TIERS[i].min) return REP_TIERS[i];
    return REP_TIERS[0];
  }
  priceMultiplier(factionId){ return this.tier(factionId).modPrice; }
}

// ---------------- RECUERDOS ----------------
export class MemorySystem {
  constructor(state){
    this.state = state;
    this.played = new Set(state.memoriesPlayed || []);
  }
  /** Revisa triggers; devuelve el id de la primera memoria nueva disparada */
  check(){
    for (const t of STORY.memoryTriggers){
      if (this.played.has(t.id)) continue;
      if (checkCondition(t.when, this.state)){ this.play(t.id); return t.id; }
    }
    return null;
  }
  play(id){
    if (this.played.has(id)) return false;
    const m = MEMORIES[id];
    if (!m) return false;
    this.played.add(id);
    this.state.memoriesPlayed = Array.from(this.played);
    this.state.showMemory?.(m);
    return true;
  }
}

// ---------------- ACTOS E HITOS ----------------
export class StorySystem {
  constructor(state){
    this.state = state;
    this.currentAct = state.currentAct || 'act1';
    this.milestones = new Set(state.milestones || []);
  }
  /** Devuelve {newAct?, newMilestones:[]} para que el juego muestre los banners */
  update(){
    const out = { newAct: null, newMilestones: [] };
    for (const act of STORY.acts){
      if (this.state.level >= act.minLevel && this.state.regionIndex >= act.minRegion){
        if (this.currentAct !== act.id){
          this.currentAct = act.id;
          this.state.currentAct = act.id;
          out.newAct = act;
        }
      }
    }
    for (const m of STORY.milestones){
      if (this.milestones.has(m.id)) continue;
      if (checkCondition(m.when, this.state)){
        this.milestones.add(m.id);
        out.newMilestones.push(m.text);
      }
    }
    this.state.milestones = Array.from(this.milestones);
    return out;
  }
}
