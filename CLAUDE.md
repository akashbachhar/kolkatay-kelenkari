# Kolkatay Kelenkari (কলকাতায় কেলেঙ্কারি)

A GTA-style third-person open-world browser game set in north and central Kolkata.
Three.js r170 + Vite 5, deployed on Vercel: every push to `main` goes live at
https://kolkatay-kelenkari.vercel.app about a minute later.

## Run
- `npm install`, then `npm run dev` (http://localhost:5173); `npm run build` → `dist/`
- URL flags: `?auto=1` skips the title, `?gfx=0|1|2` forces graphics quality (Low/Medium/High),
  `?zone=dak` starts at Dakshineswar, `?rec=1` freezes the clock so a script can step frames with `kk.step(dt)`,
  `?tm=agx` swaps the ACES tone mapping for AgX (tried; ACES kept), `?assets=0` uses the painted ground textures instead of the downloaded ones.
- `window.kk` exposes the game for debugging: `player, scene, camera, renderer, traffic, police, puja, race, ferry, sound, fx, LM, ROADS, step()`.

## How it is built
Mostly procedural: geometry is built in code, textures are painted on canvases,
and all sound and music is synthesised with Web Audio. Real CC0 assets are being added in stages
(see "Adding real assets"): so far the evening sky HDRI that lights and reflects the scene, and the ground textures.

| File | What it does |
|---|---|
| `src/main.js` | start-up with the loading bar, renderer and sky, the game loop `frame()`, keys, intro pages |
| `src/data.js` | the fixed map: `ll(lat, lon)` turns real coordinates into game metres; `ROADS`, `AREAS`, `COPS`, `BUS_ROUTES`, `PARKED`, `RACE`, `LOCKED`, `SPAWN` |
| `src/kit.js` | materials `M`, textures `T`, the `Kit` geometry builder (merges by material), `signMesh`, `lean()` (packs and frees geometry after upload) |
| `src/world.js` | ground, river, roads, filler buildings, trees, street lamps (`POLES`). The stretch between the city and Dakshineswar is filled with its own seed (`rng(7311)`, lanes `rng(919)`) after the city's `R()` draws, so the map stays as it was: blocks with lanes, riverside roads on both banks, a few trees |
| `src/trees.js` | trees by species (rain tree, krishnachura, radhachura, banyan, debdaru, coconut palm): one geometry each, one canvas atlas, instanced per 350 m square in a `LOD` (desktop swaps to the phone version past 300 m); species is picked from the spot's position, so it never changes. Leaf clumps get ragged edges in the shader and sway in the wind (`TREE_T`). `world.js` replays the old trees' `R()` draws before calling it, so the number of entries in `trees` must not change (move a tree, never remove one). An entry's 4th value forces the species |
| `src/props.js` | street props (chairs, bench, crates, sacks, rubbish bags, tyre, drums, electric box, stool, clay pots) in small groups against house fronts, placed with their own seed (`rng(4242)`, not `R()`) after the people are made; each is a collider. One `InstancedMesh` per model, refilled with the ones within 110 m (phones 60 m) every 6 m the camera moves. `kk.props.items` lists them all |
| `src/landmarks.js`, `src/landmarks2.js` | every landmark; `site(name, bengali, [x,z], rot, radius, (k, c) => …)` places one; `onRoad(...)` + `row(...)` line shops along a road |
| `src/nandan.js` | Nandan film centre (Maidan's SE corner, by A.J.C. Bose Road): hall, canvas-painted posters (original designs: পাগলু, পথের পাঁচালী, চারুলতা), box-office queue, popcorn cart, benches, 42 people. Built last and draws only its own `rng`: folk with `o.rng` skip the city's `R()` (people.js), and `c.keep()` moves seeded Maidan trees off it instead of dropping them (world.js), so the layout does not move. `?nandan=0` leaves it out (for budget comparisons) |
| `src/metro.js` | Metro Cinema on Chowringhee (Art Deco, 1935): the cream front, the fluted central tower stepping up to the neon METRO, the blade sign at the corner, the marquee with its bulbs and hoardings, two shops, the lobby (open doors, box office, chandelier, the grand staircase to the circle's landing), the auditorium along S.N. Banerjee Road (pilasters, exits, hoardings, roof plant). Posters are made-up films painted on canvases. A later landmark (below) |
| `src/quest.js` | Quest Mall, about 100 m north of its real site (the map ends first), facing Park Circus along a new avenue (Syed Amir Ali Avenue): a glass box behind a white ceramic jaali screen (alpha-tested canvas, casting patterned shadows), lit floors of shops, the atrium with its escalators, boutiques, the entrance and canopy, a forecourt with drop-off, palms, fountain, benches; the avenue lined with shophouses. The avenue is not in `ROADS` (no traffic); it is drawn on both maps and named on the HUD through `mapRoads` (landmarks.js), with the mall's outline. A bold lit "quest MALL" sign high on the atrium faces down the avenue. Shop names are made up. A later landmark (below) |
| `src/gardens.js` | the Victoria Memorial's and the Race Course's grounds, called at the end of their `site()`: striped lawns (`surface(…, {stripe})`), red laterite paths, flower beds in clipped hedges, the ponds' coping, lilies and lotus, Victorian lamp posts, benches, the terrace, balustrades and dome ribs, the Queen's statue, the Angel, the gate lions, the turf course, the stand's seats, roof, valance and clock. Its own seeds (`rng`), never `R()`. Fills `ftrees` (flowering trees with a fixed species: flame, gold, `jarul`, `pink`; planted with the city's), `seats` and `walks` (for `couples.js`). Lawns, paths and ponds carry a polygon offset, or from afar the Maidan's decal ground hides them |
| `src/real/arch.js` | building blocks for the rebuilt landmarks: `rmat()` (marble, steel, sandstone, roof tiles from the CC0 sets via `wallPatch`, plain colours if they did not load), `lod()` (a near and a far version in a `THREE.LOD`, colliders from the near one), mouldings run along walls (`mould`, `ring`, `PROF`), lathed columns with bases and Doric/Ionic/Corinthian capitals, entablatures, walls with cut-through arches (`archWall`), turned balustrades, domes from a profile, chhatris, finials, rough statues |
| `src/real/victoria.js` | the Victoria Memorial hall rebuilt: plinth on two steps with its balustrade and both staircases, the two-storey hall (arcaded loggias below, paired Ionic columns above, arched windows down the flanks), the north porch (great arch, paired Corinthian columns, niches, the sculpture group, kiosks), the south porch's Ionic colonnade, four corner towers with domed kiosks, the dome's square base with corner kiosks, the drum ringed by columns and windows, the ribbed dome, the lantern and the Angel. You can climb onto the plinth, walk into the loggias and the north porch |
| `src/real/howrah.js` | Howrah Bridge rebuilt: riveted steel K-trusses in silver-grey paint (lower chord at the road, K diagonals to mid-height, anchor arms, cantilever arms falling from the towers to the hinges, the humped suspended span), members built up from plate webs and see-through lattice lacing (an alpha-tested canvas, `member()`), gusset plates, sway and lateral bracing, latticed tower legs with portal girders, X bracing and red aircraft lights, sandstone piers. The lower chords are walls: the footpaths outside them are reached at the Kolkata end |
| `src/real/writers.js` | Writers' Building rebuilt: the long red Greco-Roman front on B.B.D. Bagh, a rusticated ground floor of arched windows, two upper floors of pedimented windows with green louvred shutters (some open, from `rng(1777)`) between giant Corinthian pilasters, little balustrades under the first floor's windows; the central block's hexastyle portico on an arcade (you can walk in), its pediment and Minerva; the end blocks' tetrastyle porticos; cornice, balustraded parapet, statue groups. Shared helpers it added to `arch.js`: `xform` (build part in a turned frame), `block`/`post` colliders, `rwin` (windows with frames, pediments, shutters), `pilaster`, `pediment` |
| `src/real/highcourt.js` | Calcutta High Court rebuilt (Gothic Revival after the Cloth Hall at Ypres): red brick with cream stone dressings, two tiers of pointed arcades with hood moulds in front of walkable loggias, a steep slate roof with dormers and stepped gables, the belfry tower (stone-framed pointed doorway, lancets, belfry openings, battlements, four turrets with spires, the pyramid roof with lucarnes), corner pavilions with spires. `archWall` openings take `arch: 'pointed'` |
| `src/real/gpo.js` | General Post Office rebuilt (1868, white Corinthian): the rotunda on a stepped podium inside a ring of giant Corinthian columns carrying an entablature and balustrade, the drum with pilasters and round-headed windows, the ribbed dome and its columned lantern; the wings' giant colonnades on podiums with steps; two floors of pedimented windows round the body. The red sign sits on the rotunda's entablature |
| `src/couples.js` | couples in those gardens: sitting together on benches and the ponds' edges (baked like the standing crowd, merged per 300 m square) and strolling hand in hand round `walks` (two rigs each, drawn within 170 m, they wait if the player is in the way) |
| `src/human.js` | procedural people (`makeFigure`, `bake` for static poses, `animate`, `look()` picks clothes); the fallback when the models do not load |
| `src/chars.js` | people from models (`public/assets/people/*.glb`), one skinned mesh each whose parts carry a slot (skin, top, bottom, hair, shirt, tie) recoloured per person from `look()`. `rig()`: walk and run share one stride phase (no foot sliding as they blend); `play(clip)` lays a one-off clip over it (upper body only while moving: rigs made with `split`). Rigs keep the drawn figures' handles (`armL`, `armR`, `foreL`, `foreR`, `body`, `head`) as plain objects whose rotation is added to the clip in the figure's frame, so code that poses drawn people poses these too. `makeHero` (the protagonist: charcoal suit, aqua shirt, sunglasses; jab, hook, kick, hit reaction), `makeCop` (white uniform, cap and lathi fixed to bones; the lathi swing is the sword-slash clip), `makePerson` (walkers, visitors, turned-out drivers), `bakeModel` (the standing crowd: a low-poly copy posed from a clip frame, `POSES`). `?people=0` or a failed load: all drawn (`human.js`). Bus passengers are baked models too (`traffic.riders()`); the other vehicle riders, the ferry passengers and the jockey stay drawn |
| `src/horse.js` | racehorse and jockey |
| `src/traffic.js` | vehicles on a road graph (taxi, bus, double-decker, tram, rickshaw, bike, police car, and the private cars of `cars.js`: kinds 7–10, spawned from their own seed `rng(5150)`, each painted per car through `instanceColor`); only vehicles within 380 m are drawn. Vehicles but trams stop at a red light with their nose on the stop line (`signals.js`); the ones queued behind wait too (a queue gives up after 45 s) and never ghost through. Vehicles are drawn with roll and pitch (`v.roll`, `v.pitch`). `busInside()` fits out both buses (plank floor, benches in rows `seatRows`/`SEAT_Z`, rails and straps, poles, Bengali notices, the driver's platform, dash, engine cover, garland). `riders(kit, lite)` replaces the buses' drawn passengers with baked models (seated, strap-hanging, a conductor at the door) using `Math.random` only; the seeded `crowd()` draws for the old drawn ones still happen, so the map does not move. Passengers have their own packed instance slots (`v.ps`, `s.pn`): none in a parked bus, bus riders only within `pasD` (120 m, phones 60 m), as they are 10–20k triangles a bus |
| `src/drive.js` | driving any vehicle, first-person cockpit, crashes. With the hero model, `seat()` puts him in the driver's seat each frame (his root in vehicle space: `SEAT`, rotation order `YXZ` like the vehicles so a bike's lean is about its own forward axis), legs bent (`HOLD`, through the rig handles). `ik()` solves both arms by two-bone IK every frame: in a taxi or bus onto the rim at ten to two, following the wheel as it turns (`SPIN`); on a bike onto the handlebar grips (`GRIPS`; the hero's arms are short, so he sits forward and leans over the tank); the forearm twisted so the fingers wrap it; arm bones are set outright from the pose kept at sitting down (`unIk()` puts it back). `curl()` closes the fingers (wheel or handlebars). The vehicle's drawn bust of him is hidden (`v.hero`). In first person he stays visible: `noHead()` shrinks his head bone (and the sunglasses on it) and the camera sits at his eyes (`EYE`). In first person in a taxi the instanced cab is hidden (`v.inside`) and `taxiCabin()` draws the cab without its sill-height lid (`taxiKit(true)`), fitted out inside (bench seats in a cotton cover, floor, pedals, door panels, dash and gauges, mirror with a marigold garland). `camera()` calls `traffic.redraw(v)` after the move, so the player's vehicle is drawn where he sits, not a frame behind. In a taxi he is drawn at `CAB_S` (92%), sitting low and leaning back, so his head clears the roof. `feet()` moves the hero's foot IK bones (`FootL`/`FootR`, parented to the root, not the shins) with the bent legs, or the feet hang through the floor. Buses handle heavily: slow to gather speed, long to stop, slow steering, turning about the rear axle (bicycle model) with body roll; every vehicle but the bike pitches under acceleration and braking (`v.pitch`). The private cars use their spec in `CARS` (seat, scale, wheel, eye, top speed, pull) and a first-person cabin painted in the car's colour |
| `src/cars.js` | the private cars, `CARS` by kind: 7 hatchback, 8 saloon, 9 SUV, 10 private Ambassador (the taxi's body in a private colour, `taxiKit(…, paint)`). `carKit(k, inside)` lofts the body, glass and roof (`Kit.loft`), pillars lying on the glass (`glassZ`), wheels, doors, lamps, grille, plates; passing cars get stand-in seats under a dark lid, the player's own in first person the body cut open (`cutTop`) and `carCabin()` (seats, dash and dials, pedals, door panels, headliner, mirror). One white clear-coated paint (`carPaint()`), tinted per car. The hero's head must clear `roofIn` and his feet the `floor` (check both when changing a car) |
| `src/signals.js` | traffic lights at the graph's junctions (3+ roads): one post on the left kerb per approach with a stop line, two phases by axis swapping every `CYCLE` (30 s), so a red lasts 30 s, then green (amber is never lit). Each junction's start in the cycle comes from its position, not `R()`. Posts are colliders, drawn instanced within `near` (200 m, phones 130 m). `red(e)` is what `traffic.js` asks |
| `src/player.js`, `src/people.js` | the boy; pedestrians and roaming crowd |
| `src/police.js`, `src/pcars.js` | wanted level and arrests; police cars that chase at 3+ cases. A car routes by Dijkstra over the junctions (`plan()` drops every point already passed, or it circles). It drops its officers when it has the player blocked (alongside and nearly stopped), the player's vehicle is slow or pinned, or the player is on foot nearby; they chase on foot and arrest. If the player gets clear they jog back (`o.ret`) and climb in, and the car chases again. `figure()` gives a deployed officer a free rig, or the farthest idle street officer's, so none is drawn without a figure |
| `src/puja.js`, `src/ferry.js` | the Dakshineswar puja cut-scene; the Babughat ferry |
| `src/score.js`, `src/hud.js` | points and discovered places (reset every visit); minimap, M map, P places list |
| `src/audio.js`, `src/musicgen.js` | sound effects; the soundtrack, composed in a Web Worker (explore / chase / temple loops) |
| `src/fx.js` | post-processing: bloom, colour grade, ambient occlusion and SMAA, three quality tiers (G key) |
| `src/collide.js` | colliders in a spatial hash, each with a bottom `y0` and top `h`: `addBox`, `addCirc`, `resolve`, `hits`, `floorAt`, `solid`. Tops within `STEP` (0.55 m) of your feet are floors you step onto; ponds are `nf` (never a floor). Every `Kit` box/cyl/cone/dome built inside `site()` becomes a collider automatically (`Kit.note`); grass, gravel, water and flat decals are skipped |

## Game rules (keep these)
- Cases: an offence counts only if police are within 50 m. Hidden rules: with 1–2 cases, getting 500 m from the first offence clears them; with 3 cases the chase lasts 5 minutes. Never show timers or distances.
- 3 cases → one police car chases; each case beyond that adds one more car (up to 5). Officers get out when the player is stopped or boxed in. Cleared cases send the cars back to Lalbazar.
- The Dakshineswar puja clears all cases and gives +1000. The ferry does not clear cases.
- Taking an empty parked vehicle is never an offence; pulling a driver out is, if police see it.
- Points: arrest −500; the full table is on the first intro page in `index.html`.
- No pop-ups except the lock message (`#lock`) and the arrest screen (`#busted`).

## Performance budget (phones crashed before; keep within this)
- Phones (`TOUCH` in `main.js`) run plain rendering with no sun shadows, half-size textures and mono music.
- At load, every mesh and texture is uploaded to the GPU, then CPU copies are freed. Keep that pass for anything new.
- Static crowds, trees and shops are merged or instanced and chunked by area so far ones are culled. Do the same for new repeated things.
- Check new work with `kk.renderer.info.render` (calls, triangles) and texture memory; aim for under about 2 M triangles drawn and under about 200 MB of texture on phones (doubled: realism comes first, as long as phones still load).

## Adding real assets (the next step)
- Put files in `public/assets/…` and load them by URL (`/assets/...`), or import them from `src/` to get hashed file names.
- Models: glTF/GLB via `GLTFLoader`, ideally compressed with Draco or Meshopt (`gltf-transform optimize`); textures as KTX2/Basis (`KTX2Loader`) to save GPU memory on phones.
- Load everything inside the existing loading bar (`prog()` in `main.js`) so PLAY still appears only when all is ready.
- Use only assets you have the rights to (CC0 sources: Poly Haven, ambientCG, Kenney, Quaternius). Keep the total download reasonable for mobile data.
- `tools/assets.mjs` downloads and converts everything (`cd tools && npm install && node assets.mjs [job]`); it has its own
  `package.json` so the game build stays lean. Each file is listed in `public/assets/CREDITS.md`. Desktop gets 1k files, phones 512.
- Sky: `public/assets/hdri/evening_*.hdr` (Poly Haven "Venice Sunset", sun capped because the game has its own sun light) becomes
  `scene.environment` through PMREM, turned by `environmentRotation` so its sun lines up with `sunDir`. The painted `Sky` stays the
  visible background. If the file fails to load, the painted sky is used for the environment too.
- Ground: `src/assets.js` loads KTX2 sets from `public/assets/tex/` (asphalt, paving, ground, grass, ghat; desktop 1k colour + 512 normal
  + 1k roughness, phones 512 colour only) before `initMats`. `surface()` in `kit.js` lays them by position in metres (`TILE`), flat or
  per face (`tri`), with repeat-breaking, an overlay on the mesh UVs (road markings, `roadMarks()`) and wet stone near the river.
  `TINT` corrects their colour under the blue evening light. If loading fails, the painted textures are used.
- Walls: the same loader brings plaster, brick, red-oxide and rusty tin sets. `wallPatch(mat, o)` in `kit.js` lays them by
  object position (per face, no UVs needed) and adds procedural grime: monsoon streaks, drips under each floor's ledge
  (`floors`), rising damp at the bottom, stains on flat roofs. `mode: 'detail'` keeps the painted colour and adds only the
  plaster's relief and blotches (strength `k`); `mode: 'full'` multiplies in the whole texture (`gain` brightens dark ones).
  The landmark materials in `initMats` and the filler houses in `world.js` use it. Vehicles, ferry and horse keep the plain
  versions through `M.P` (white, cream, tin, stone, conc), so nothing on wheels gets wall grime.
- Props: `node assets.mjs props` joins each Poly Haven model into one mesh, simplifies it to a few hundred triangles and
  writes them all into `public/assets/props/props.glb` (plain geometry), with a colour map per model (`<name>_512.ktx2`
  desktop, `_256` phones). `loadProps()` in `assets.js` loads them inside the loading bar; `?assets=0` or a failed load
  means no props. Add a model by adding a row to `PROPS` in the tool and using its name in a group in `props.js`.
- People: `node assets.mjs people` takes four Quaternius models from poly.pizza (man, man in suit, woman in dress, woman in
  tunic and trousers; same 31-bone skeleton), joins each into one skinned mesh with `COLOR_0` and `_SLOT`, turns bare legs
  into trousers or a full-length dress, keeps the walk/run/idle/punch/swordslash/sitting clips and compresses with meshopt
  (`MeshoptDecoder` in `loadPeople()`). It also writes `<name>_lo.glb`, half the triangles and no clips (the full model's clips
  drive it: same bones), for the baked crowd; the models are flat-shaded, so normals are dropped to weld before simplifying.
  `hero.glb` is "Business Man" (62-bone skeleton, its four parts on four skins merged onto one). The files keep a 100× scale
  on the mesh node: measure people only after `skeleton.update()`, and never call `pose()` on the loaded model (it bakes that
  scale into the bones). Gameplay never reads the clips: punch reach and timing, the arrest and its five blows are as before.
- Keep the map fixed: `R()` is one seeded sequence for the whole city. When the downloaded textures replace painted ones, `initMats`
  skips the exact number of random draws the painted ones would have used (`skip(717790)`, `skip(100600)`). If you change the painted
  road/paving/grass/ground code, re-measure those counts, or buildings and trees will move.
- Later landmarks (`metro.js`, `quest.js`) replace seeded houses without moving anything: `c.cut(w, d, ox, oz)` in `site()` marks ground whose
  houses are still drawn for (every `R()` call happens) but not built; until `settle()` (`collide.js`, called in `main.js` once police and puja
  are built) each stays solid as a ghost, and the landmark's own colliders and its crowd's wait (`late`), so props and crowds placed while the
  city is built land as before. Props that stood against a cut house are dropped afterwards. Build them only from their own `rng`, pass
  `o` to `c.roam` and `{ rng }` to people, never add trees. `?later=0` leaves them out (budget comparisons).
- Rebuilt landmarks (`src/real/`): the old builder code stays, wrapped in `c.ghost((k, c) => …)`: it still runs (every `R()` draw, its people,
  trees and wander areas as before), but its shapes are thrown away and its colliders are ghosts until `settle()`. The new model is built in
  `c.later(k => …)` (colliders wait for `settle()`), and `c.zone(w, d)` drops props that stood against the old walls. Code that also draws
  from a fixed `rng` (e.g. `victoriaGrounds`, `rng(1901)`) must still run exactly once: split the building's parts out (`victoriaTerrace`) and
  ghost only those. `?real=0` shows the old models. Check with the fingerprint (next `R()`, posts, props, trees, seeded people, LM) both ways.
- Landmark textures: `node assets.mjs landmarks` adds marble, sandstone blocks and clay roof tiles (Poly Haven, CC0) to the
  sets `loadSurfaces` loads (`TILE` in `assets.js`); `rmat()` in `real/arch.js` uses them.

## Workflow
- Push to `main` to deploy. Commit messages describe the change in plain words.
- Test on a phone-sized viewport too, since phones crash first.
