# SIKO Survivor: Angry Peet

Izometrická arkádová mlátička na vlny z prodejny SIKO Koupelny. Grafika je kreslená kódem
(Canvas 2D), zvuky jsou generované přes Web Audio, žádné externí soubory.

## Jak hrát hned
Otevři `dist/index.html` (nebo `Peetuv_Tantrum.html` o složku výš) dvojklikem v prohlížeči.

## Ovládání
| Klávesa | Akce |
|---|---|
| WASD / šipky | pohyb |
| myš | míření |
| levé tlačítko / mezerník (držet) | máchnutí štětkou, každé zároveň vyhodí štětku |
| Shift | úskok (krátká nesmrtelnost) |
| samo | vrh záchodu a obíhající kachnička (až když je získáš) |
| E / pravé tlačítko | kachní laser (při plné zuřivosti) |
| P / Esc | pauza |
| M | zvuk |
| R | nová hra |

## Novinky
- Časomíra nahoře uprostřed, vedle ní 🎵 tlačítko na hudbu (hudba se generuje v kódu: menu / vlna / boss).
- V pauze jde hru ukončit (návrat do menu, skóre se nezapíše).
- Nepřátelé dávají za ránu aspoň 25, bossové 30–40. Za zabití se už neléčí (kafe a +20 % po vlně zůstávají).
- Nový nepřítel: parta chlapů v teplákovkách, chodí po 2–4 („More, to proč není zadarmo?“, „Na něj!“, „Sejměte ho!“).
- Vozík řídí skladník, který ráčkuje (ʁ). Na zdech jsou propagační plakáty a bezpečnostní cedule.
- Nepřátelé se už nezasekávají ve dveřích v zázemí (cesty podle velikosti postavy + vyprošťování).

## Menu a žebříček
Hra začíná hlavním menu (Spustit hru / Žebříček). Úvodní scéna nejde přeskočit.
Po smrti se hráč v top 10 zapíše jménem. Společný žebříček běží přes Supabase,
nastavení je v `ZEBRICEK_SUPABASE.md` a `src/config.js`. Bez nastavení se žebříček ukládá jen v prohlížeči.

## Mobil a tablet
Na dotykovém zařízení se samo zapne dotykové ovládání (na PC se nic nemění):
- levý palec kdekoli na levé půlce = joystick,
- 🪠 nebo pravá půlka obrazovky (držet) = máchání štětkou, míří samo na nejbližšího nepřítele,
- 💨 úskok, 🦆 kachní laser (po bossovi), ⏸ pauza, ⛶ celá obrazovka.
Na mobilu je nižší rozlišení vykreslování, méně částic a bez rozmazaných září, aby hra běžela plynule.

## Zbraně
- **Štětka** – základní zbraň od začátku. Každé máchnutí zároveň vyhodí štětku.
- **Vrh záchodu** a **obíhající kachnička** – získáš je jako kartičku „NOVÁ ZBRAŇ“ při výběru vylepšení po vlně.
- **Kachní laser** – odemkne se po poražení prvního bosse (5. vlna), pak se nabíjí zuřivostí.

## Vývoj
Potřebuješ [Node.js](https://nodejs.org) 20+.

```
npm install
npm run dev      # spustí vývojový server s automatickým obnovením
npm run build    # vyrobí jediný soubor dist/index.html
```

## Struktura
| Soubor | Co dělá |
|---|---|
| `src/main.js` | herní smyčka, intro, přechody mezi vlnami, pauza, konec hry |
| `src/state.js` | sdílený stav hry, skóre, rekord (localStorage) |
| `src/map.js` | půdorys prodejny: zdi, zboží, místa příchodu zákazníků |
| `src/player.js` | Peet: pohyb, úder, úskok, laser, kachnička |
| `src/enemies.js` | typy zákazníků a jejich chování |
| `src/waves.js` | skládání vln a postupné vpouštění zákazníků |
| `src/upgrades.js` | vylepšení mezi vlnami |
| `src/bosses.js` | chování a útoky bossů |
| `src/hazards.js` | nebezpečí na zemi (lepidlo, gejzíry, tlaková vlna, pěna) |
| `src/forklift.js` | vysokozdvižný vozík ve skladu |
| `src/clerks.js` | prodejci v kanclech |
| `src/skills.js` | automatické skilly: vrh záchodu a obíhající kachnička |
| `src/peetSprite.js` | vzhled Peeta (náhled: `npm run dev` a otevřít `/preview.html`) |
| `src/combat.js` | zásahy, projektily, rozbitné zboží, kafe a energiťáky |
| `src/pathfinding.js` | hledání cesty (BFS mřížka) |
| `src/physics.js` | kolize se zdmi a paprsky |
| `src/render.js` | veškeré kreslení |
| `src/hud.js` | HUD a okna (menu, vylepšení, pauza, konec) |
| `src/audio.js` | procedurální zvuky |

## Nepřátelé
- **Reklamující zákazník** – základní, jde po tobě a mlátí účtenkou
- **Řemeslník** (od 2. vlny) – rychlý, slabší
- **Chci mluvit s vedoucím** (od 3. vlny) – drží si odstup a hází katalogy
- **Důchodce se sedátkem** – pomalý, odolný, silný úder, občas hodí sedátko
- **Důchodce s chodítkem** (od 3. vlny) – skoro se neodstrčí a občas nečekaně zrychlí
- **Týpek se zlatým řetězem** (od 4. vlny) – tlustý týpek v černé teplákovce, vydrží hodně a umí se rozběhnout
- **Ochranka** – přivolává ji Generální ředitel

## Bossové (každá 5. vlna, pak znovu dokola a silnější)
| Vlna | Boss | Útoky |
|---|---|---|
| 5 | Inspektor z centrály | rozběh, úder kufrem |
| 10 | Mistr obkladač | vějíř obkladaček, louže lepidla (zpomalí) |
| 15 | Paní Reklamace | tlaková vlna „VEDOUCÍHO!!!“ (přeskoč úskokem), přivolá zákazníky |
| 20 | Havarijní instalatér | roztočený hasák, gejzíry z podlahy |
| 25 | Robo-vana 3000 | najíždění, kropení dokola, pěna za sebou |
| 30 | Generální ředitel | smlouvy do všech stran, ochranka, v půlce zdraví teleport a dopad |

Po poražení bosse si vybíráš 2 vylepšení místo jednoho.

## Prodejna
- Zákazníci chodí hlavním vchodem, ze skladu, z rohu a z WC v zázemí.
- Z chodby vede průchod do skladu. Ve skladu jezdí vysokozdvižný vozík, který srazí Peeta i zákazníky.
- V kanclech sedí prodejci u počítačů (jen kulisa) a občas prohodí hlášku.

- Ve skladu stojí podél stěn paletové regály s krabicemi a stohy dlažby.
- Stojan v prodejně je vzorkovna obkladů s vzorkovými deskami (mramor, mozaika, dřevo, metro…).
- Kancly mají příčky s matným sklem, stoly s klávesnicí, hrnkem a telefonem, kartotéky, tiskárny a tabuli s plánem.
- V zázemí je kuchyňka (linka, dřez, mikrovlnka, kávovar, lednice, stůl se židlemi), skříňky v šatně a záchody ve WC.
