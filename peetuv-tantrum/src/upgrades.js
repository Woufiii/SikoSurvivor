// Vylepšení, která si hráč vybírá mezi vlnami
export const UPGRADES = [
  // nové zbraně (nabízí se, dokud je Peet nemá)
  { id: 'wcUnlock', weapon: true, icon: '🚽', name: 'Vrh záchodu', desc: 'Peet sám jednou za čas hodí záchod. Při dopadu šplouchne a zraní všechny okolo.', max: 1, req: p => !p.hasWc, apply: p => { p.hasWc = true; p.wcCd = 0.5; } },
  { id: 'duckUnlock', weapon: true, icon: '🦆', name: 'Obíhající kachnička', desc: 'Kolem Peeta krouží satanistická kachnička a zraní každého, koho trefí.', max: 1, req: p => !p.hasDuck, apply: p => { p.hasDuck = true; } },
  { id: 'dmg', icon: '🪠', name: 'Těžší štětka', desc: 'Úder i hozená štětka dávají +1 poškození.', max: 5, apply: p => { p.dmg += 1; } },
  { id: 'rate', icon: '⚡', name: 'Rychlé ruce', desc: 'Mácháš štětkou o 18 % rychleji.', max: 4, apply: p => { p.attackRate *= 0.82; } },
  { id: 'range', icon: '📏', name: 'Prodloužená násada', desc: 'Dosah úderu +0,35.', max: 3, apply: p => { p.range += 0.35; } },
  { id: 'throw', icon: '🧹', name: 'Létající štětky', desc: 'Každé máchnutí vyhodí o štětku víc.', max: 3, apply: p => { p.throwCount += 1; } },
  { id: 'wcRate', icon: '🚽', name: 'Rychlý instalatér', desc: 'Záchod hází o 25 % častěji.', max: 4, req: p => p.hasWc, apply: p => { p.wcRate *= 0.75; } },
  { id: 'wcSize', icon: '💦', name: 'Velké šplouchnutí', desc: 'Záchod má větší dosah a +2 poškození.', max: 4, req: p => p.hasWc, apply: p => { p.wcRadius += 0.35; p.wcDmg += 2; } },
  { id: 'wcCount', icon: '🚾', name: 'Výprodej záchodů', desc: 'Hodí o jeden záchod víc najednou.', max: 3, req: p => p.hasWc, apply: p => { p.wcCount += 1; } },
  { id: 'duckCount', icon: '🦆', name: 'Kachní rodinka', desc: 'Kolem Peeta obíhá další kachnička.', max: 3, req: p => p.hasDuck, apply: p => { p.duckCount += 1; } },
  { id: 'duckDmg', icon: '😈', name: 'Pekelná kachna', desc: 'Kachničky dávají +1 poškození.', max: 4, req: p => p.hasDuck, apply: p => { p.duckDmg += 1; } },
  { id: 'duckOrbit', icon: '🌀', name: 'Kachní tornádo', desc: 'Kachničky obíhají rychleji a v širším kruhu.', max: 3, req: p => p.hasDuck, apply: p => { p.duckSpeed *= 1.25; p.duckRadius += 0.3; } },
  { id: 'hp', icon: '☕', name: 'Kafe z automatu', desc: 'Max. zdraví +25 a plné doplnění.', max: 4, apply: p => { p.maxHp += 25; p.hp = p.maxHp; } },
  { id: 'armor', icon: '🛡️', name: 'Nervy ze železa', desc: 'Dostáváš o 15 % menší poškození.', max: 3, apply: p => { p.armor *= 0.85; } },
  { id: 'speed', icon: '👟', name: 'Pracovní boty', desc: 'Pohyb o 12 % rychlejší, úskok se dobíjí rychleji.', max: 3, apply: p => { p.speed *= 1.12; p.dashRate *= 0.85; } },
  { id: 'rage', icon: '💢', name: 'Krátká zápalná šňůra', desc: 'Zuřivost se plní o 35 % rychleji.', max: 3, req: p => p.hasLaser, apply: p => { p.rageMul *= 1.35; } },
  { id: 'laser', icon: '🔴', name: 'Rudý laser', desc: 'Laser je o 50 % silnější a širší.', max: 3, req: p => p.hasLaser, apply: p => { p.laserMul *= 1.5; } },
  { id: 'steal', icon: '🧾', name: 'Vyřízená reklamace', desc: 'Každý vyřízený zákazník ti vrátí 3 zdraví.', max: 3, apply: p => { p.lifesteal += 3; } }
];

export function pickUpgrades(taken, player, count = 3) {
  const pool = UPGRADES.filter(u => (taken[u.id] || 0) < u.max && (!u.req || u.req(player)));
  const out = [];
  // dokud chybí nějaká zbraň, je mezi kartičkami vždy jedna nová zbraň
  const weapons = pool.filter(u => u.weapon);
  if (weapons.length > 0) {
    const w = weapons[Math.floor(Math.random() * weapons.length)];
    out.push(w);
  }
  const rest = pool.filter(u => !u.weapon);
  while (out.length < count && rest.length > 0) {
    const i = Math.floor(Math.random() * rest.length);
    out.push(rest.splice(i, 1)[0]);
  }
  // náhodné pořadí
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
