// ============================================================
// ROTTEN EMPIRE — Fase 3 · critters.js
// Registro data-driven de animalitos tiernos por arquetipo.
// kind: hopper (salta) | bird (vuela) | walker (camina) | swimmer (nada en charcos)
// glow: emite luz. xp: recompensa por acariciar (una vez).
// ============================================================
export const CRITTERS = {
  // --- Reino natal / Bosque ---
  bunny:      { name:'Conejito',     color:'#e8d8c8', w:16, h:14, kind:'hopper', xp:3, ears:'long' },
  squirrel:   { name:'Ardilla',      color:'#b06a3a', w:14, h:12, kind:'hopper', xp:3, tail:'fluffy' },
  bird:       { name:'Pajarillo',    color:'#e8b23a', w:14, h:12, kind:'bird',   xp:3 },
  // --- Caverna ---
  firefly:    { name:'Luciérnaga',   color:'#ffe98a', w:8,  h:8,  kind:'bird',   xp:3, glow:true },
  mouse:      { name:'Ratoncito',    color:'#a8a8b8', w:12, h:10, kind:'hopper', xp:3, tail:'thin' },
  // --- Desierto ---
  lizard:     { name:'Lagartija',    color:'#9ac96a', w:16, h:10, kind:'hopper', xp:3 },
  camel:      { name:'Camejito',     color:'#d8b88a', w:26, h:20, kind:'walker', xp:3, hump:true },
  // --- Montaña ---
  marmot:     { name:'Marmota',      color:'#a8885a', w:18, h:14, kind:'hopper', xp:3, chubby:true },
  goat_kid:   { name:'Cabrilla',     color:'#d8d0c0', w:16, h:14, kind:'hopper', xp:3, horns:true },
  hawk:       { name:'Aguilucho',   color:'#b08a5a', w:18, h:12, kind:'bird',   xp:3 },
  // --- Nieve ---
  penguin:    { name:'Pingüino',     color:'#2a2a3a', w:16, h:18, kind:'walker', xp:3, belly:'#f0f0f8', waddle:true },
  arctic_fox: { name:'Zorro ártico', color:'#e8ecf4', w:18, h:14, kind:'hopper', xp:3, tail:'fluffy', ears:'pointy' },
  seal:       { name:'Foquita',      color:'#c8d0dc', w:22, h:12, kind:'walker', xp:3, whiskers:true },
  // --- Ciudad pobre / rica ---
  city_cat:   { name:'Gato callejero', color:'#6a6a72', w:16, h:14, kind:'walker', xp:3, cat:true, tail:'thin' },
  pigeon:     { name:'Paloma',       color:'#b0b0c0', w:14, h:12, kind:'bird',   xp:3 },
  rat:        { name:'Rata',         color:'#8a8a92', w:14, h:10, kind:'hopper', xp:3, tail:'thin' },
  persian_cat:{ name:'Gato persa',  color:'#f0e8d8', w:16, h:14, kind:'walker', xp:3, cat:true, tail:'fluffy' },
  songbird:   { name:'Pájaro cantor',color:'#7ac0e8', w:14, h:12, kind:'bird',   xp:3, crest:true },
  fancy_dog:  { name:'Perrito fino', color:'#e8c8a8', w:18, h:14, kind:'walker', xp:3, floppy_ears:true },
  // --- Jungla ---
  parrot:     { name:'Loro',         color:'#e85a3a', w:16, h:14, kind:'bird',   xp:3, crest:true },
  monkey:     { name:'Monito',       color:'#9a6a3a', w:16, h:16, kind:'hopper', xp:3, tail:'curl' },
  golden_frog:{ name:'Rana dorada', color:'#e8c832', w:12, h:10, kind:'hopper', xp:5, glow:true },
  // --- Pantano ---
  frog:       { name:'Ranita',       color:'#6ac96a', w:12, h:10, kind:'hopper', xp:3 },
  dragonfly:  { name:'Libélula',     color:'#7ac8e8', w:14, h:8,  kind:'bird',   xp:3, glow:true },
  turtle:     { name:'Tortuguita',   color:'#6a8a5a', w:20, h:12, kind:'walker', xp:3, shell:true },
  // --- Castillo / zona jefe ---
  raven:      { name:'Cuervo',       color:'#1a1a22', w:16, h:12, kind:'bird',   xp:3 },
  royal_cat:  { name:'Gato real',    color:'#8a5a2a', w:16, h:14, kind:'walker', xp:3, cat:true, crown:true },
  castle_mouse:{name:'Ratón de castillo', color:'#9a8a78', w:12, h:10, kind:'hopper', xp:3, tail:'thin' },
  free_soul:  { name:'Alma libre',   color:'#b0e8ff', w:10, h:12, kind:'bird',   xp:10, glow:true },
};

// Los que aparecían en F2 con otros ids siguen funcionando (alias)
export const CRITTER_ALIASES = { bird:'songbird' };
