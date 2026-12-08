import * as THREE from 'three';
import { M, PI, rng } from '../kit.js';
import { rmat, lod, mould, ring, PROF, column, balustrade, rwin, pilaster, post } from './arch.js';
import { shops } from './newmarket.js';

// The Grand Hotel on Chowringhee, rebuilt (1930s, Neoclassical; now the Oberoi Grand). Site frame: the Chowringhee front at +z. A long
// white front: the Grand Arcade on the street, a colonnade of Tuscan columns before lit shop fronts (walkable end to end), carrying
// a balustraded terrace; three floors of framed windows with cornices and balconettes between giant pilasters; a full cornice and
// parapet; the central block raised and brought forward, its attic carrying the hotel's name; a set-back floor on the roof.

const X = 48, ZF = 17, ZC = 22.4, G = 5.6, FL = 3.6, TOP = G + 3 * FL; // half length, the front face, the colonnade's line, the ground floor, a floor, the eaves

function hotel(k, D) {
  const W = rmat('plasterW'), Fl = rmat('marbleIn'), q = rng(1938), op = () => (q() * 3) | 0;
  // the body; the set-back rooftop floor
  k.box(W, 2 * X, TOP, 34, 0, 0, 0); k.add(rmat('roof'), new THREE.BoxGeometry(2 * X - .4, .05, 33.6), 0, TOP + .03, 0);
  k.box(W, 60, 3.4, 20, 0, TOP, -4); ring(k, W, PROF.cornice(.7), 60, 20, 0, -4, TOP + 2.95);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) k.add(rmat('glassD'), new THREE.PlaneGeometry(1.6, 1.8), -27 + i * 6, TOP + 1.6, s > 0 ? 6.03 : -14.03, s > 0 ? 0 : PI);
  // the arcade: shop fronts in the ground floor, the colonnade, its ceiling, the terrace with its balustrade
  const nb = 26, bw = 2 * X / (nb - 1);
  { const g = new THREE.PlaneGeometry(2 * X - 1, 3.6), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (2 * X - 1), uv.getY(i) * 3.6); // (its texture is laid in metres)
    k.add(shops(), g, 0, .3 + 1.8, ZF + .03); }
  if (D) for (let i = 0; i < nb; i++) k.add(M.steel, new THREE.BoxGeometry(.14, 3.6, .1), -X + i * bw, 2.1, ZF + .06);
  for (let i = 0; i < nb - 1; i++) { const x = -X + (i + .5) * bw; k.add(rmat('glassD'), new THREE.PlaneGeometry(2.6, .75), x, 4.42, ZF + .02); } // the fanlights over the shops
  mould(k, W, PROF.course(1), [X, ZF], [-X, ZF], 3.9);
  for (let i = 0; i < nb; i++) { const x = -X + i * bw; column(k, W, x, ZC, 0, G - .7, .36, 'doric', D); post(k, x, ZC, .48, 0, G); }
  k.add(W, new THREE.BoxGeometry(2 * X + .8, .7, ZC - ZF + 1), 0, G - .35, (ZF + ZC) / 2 + .2); k.add(Fl, new THREE.BoxGeometry(2 * X, .03, ZC - ZF - .2), 0, G - .72, (ZF + ZC) / 2);
  mould(k, W, PROF.cornice(.8), [X + .4, ZC + .7], [-X - .4, ZC + .7], G - .5);
  k.add(Fl, new THREE.BoxGeometry(2 * X - .4, .02, ZC - ZF + .6), 0, .01, (ZF + ZC) / 2);
  balustrade(k, W, [-X, ZC + .4], [X, ZC + .4], G, 1, D, bw * 2);
  // the upper floors: windows with cornices, balconettes, giant pilasters between the bays
  const nw = 24;
  for (let i = 0; i < nw; i++) { const x = -X + 2 * X * (i + .5) / nw; if (Math.abs(x) < 11) continue;
    for (let f = 0; f < 3; f++) { const y = G + f * FL + .7; rwin(k, D, 1.5, 2.4, x, y, ZF, 0, { ped: f === 0 ? 'tri' : 'cornice', open: op() });
      if (D && f > 0) { k.add(W, new THREE.BoxGeometry(2.2, .14, .7), x, y - .07, ZF + .35); balustrade(k, W, [x - 1, ZF + .62], [x + 1, ZF + .62], y, .7, D, 2); } } }
  if (D) for (let i = 0; i <= nw; i += 2) { const x = -X + 2 * X * i / nw; if (Math.abs(x) > 11) pilaster(k, W, .8, x, G, ZF, 0, 3 * FL - .2, D); }
  for (const y of [G + FL - .1, G + 2 * FL - .1]) mould(k, W, PROF.course(.8), [X, ZF], [-X, ZF], y);
  mould(k, W, PROF.cornice(1.3), [X, ZF], [-X, ZF], TOP - .8);
  k.add(W, new THREE.BoxGeometry(2 * X, 1, .35), 0, TOP + .5, ZF - .2); // the parapet
  // the sides: windows on every floor
  for (const s of [-1, 1]) { const ry = s * PI / 2;
    for (let i = 0; i < 8; i++) { const z = -17 + 34 * (i + .5) / 8; for (let f = 0; f < 4; f++) rwin(k, D, 1.4, f ? 2.4 : 3, s * X, f ? G + (f - 1) * FL + .7 : 1, z, ry, { ped: 'cornice', open: op() }); }
    mould(k, W, PROF.cornice(1.3), [s * X, s > 0 ? -17 : ZF], [s * X, s > 0 ? ZF : -17], TOP - .8); k.add(W, new THREE.BoxGeometry(.35, 1, 34), s * (X - .2), TOP + .5, 0); }
  // the central block: brought forward and raised, paired pilasters, tall arched windows, the attic with the name, a balustrade
  const cw = 22, cz = ZF + 2.5, ch = TOP - G;
  k.box(W, cw, ch, 2.5, 0, G, ZF + 1.25);
  for (let i = 0; i < 5; i++) { const x = -cw / 2 + cw * (i + .5) / 5;
    rwin(k, D, 1.8, 4.6, x, G + .7, cz, 0, { arch: true, open: op() }); rwin(k, D, 1.6, 2.8, x, G + 2 * FL + .7, cz, 0, { ped: 'seg', open: op() }); }
  if (D) for (const x of [-10.2, -6.6, -2.2, 2.2, 6.6, 10.2]) for (const o of [-.45, .45]) pilaster(k, W, .6, x + o, G, cz, 0, 3 * FL - .2, D);
  ring(k, W, PROF.cornice(1.4), cw, 2.5, 0, ZF + 1.25, TOP - .9);
  k.add(W, new THREE.BoxGeometry(cw - 2, 3.4, 2), 0, TOP + 1.7, ZF + 1.3); ring(k, W, PROF.cornice(.8), cw - 2, 2, 0, ZF + 1.3, TOP + 2.9);
  balustrade(k, W, [-cw / 2 + 1, cz - .2], [-8.5, cz - .2], TOP, 1, D, 3); balustrade(k, W, [8.5, cz - .2], [cw / 2 - 1, cz - .2], TOP, 1, D, 3);
  for (const s of [-1, 1]) { k.add(W, new THREE.BoxGeometry(1.2, 2, 1.2), s * (cw / 2 - .6), TOP + 1, cz - .6); k.add(rmat('plasterW'), new THREE.SphereGeometry(.4, D ? 12 : 6, 8), s * (cw / 2 - .6), TOP + 2.4, cz - .6); }
}

export function grandHotel(k) { lod(k, (kk, D) => hotel(kk, D), 320); }
