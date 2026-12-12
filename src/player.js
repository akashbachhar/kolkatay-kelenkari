import * as THREE from 'three';
import { makeFigure, animate, checkTex } from './human.js';
import { makeHero } from './chars.js';
import { resolve, solid, floorAt } from './collide.js';
import { bankX, BRIDGE as B, SPAWN, X1, Z0, Z1 } from './data.js';
import { POLES } from './world.js';

const PI = Math.PI, lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
// lamp posts still standing (a car can knock them down, so they are not fixed colliders)
export function poles(p, rad) {
  for (const l of POLES.list) {
    if (l.down) continue; const dx = p.x - l.x, dz = p.z - l.z, m = rad + .13; if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
    const d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { p.x = l.x + dx / d * m; p.z = l.z + dz / d * m; }
  }
}

export class Player {
  constructor(scene, camera, dom, kit = null, lite = false) {
    this.camera = camera; this.pos = new THREE.Vector3(SPAWN[0], 0, SPAWN[1]); this.vel = new THREE.Vector3(); this.vy = 0;
    this.heading = -PI / 2; this.yaw = PI / 2; this.pitch = .16; this.dist = 2.5; this.cd = 2.5; /* starts close behind him; the wheel or a pinch zooms in to 1.4 m or out to 22 m (zoom) */ this.keys = {}; this.joy = { x: 0, y: 0 }; this.run = false; this.walk = false; this.speed = 0; this.edge = 0;
    this.zone = null; this.ride = false; this.car = null; // zone: a separate area (Dakshineswar); ride: on the ferry
    this.root = new THREE.Group(); scene.add(this.root);
    // the protagonist: from the model, a charcoal suit over an aqua shirt and dark glasses (chars.js);
    // drawn, a boy in a white checked shirt and black trousers
    this.rig = (kit && makeHero(kit, lite)) || makeFigure({ top: '#ffffff', bottom: '#151518', hair: '#120d0a', skin: '#a06d49', shoe: '#1c1410', map: checkTex(), s: .96, hi: true }); this.root.add(this.rig.g); this.stepN = 0; this.tt = 0; this.combo = 0;
    // paused (Esc, main.js): no key, button, look or zoom does anything until you click back in
    addEventListener('keydown', e => { if (e.repeat || this.paused) return; this.keys[e.code] = true; if (e.code === 'KeyX') this.walk = !this.walk; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    let drag = false;
    dom.addEventListener('mousedown', e => { if (e.button !== 0 || this.paused) return; if (document.pointerLockElement === dom) this.hit(); else drag = true; }); dom.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('mouseup', () => drag = false);
    addEventListener('mousemove', e => { if (!this.paused && (document.pointerLockElement === dom || drag)) { this.lookT = 1.2; this.yaw -= e.movementX * .0026; this.pitch = Math.max(-.3, Math.min(1.35, this.pitch + e.movementY * .0022)); } });
    dom.addEventListener('wheel', e => { e.preventDefault(); if (this.paused) return; this.zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
  }
  zoom(f) { this.dist = Math.max(1.4, Math.min(22, this.dist * f)); } // f > 1 moves the camera out
  knock(fx, fz) { if (this.car || this.ride || this.tram || this.held || this.down > 0) return false; this.down = 3.6; this.vel.set(fx * 5, 0, fz * 5); this.keys = {}; this.rig.play?.('hitrecieve', 1.3); return true; }
  hit() { // a punch, straight ahead
    if (this.car || this.ride || this.tram || this.held || this.down > 0 || this.punchT > 0) return; this.punchT = .32;
    if (this.rig.play) { // the model throws a combination: right jab, left hook, then a kick, if the blows come quickly
      this.combo = this.tt - (this.lastHit ?? -9) < .9 ? (this.combo + 1) % 3 : 0; this.lastHit = this.tt;
      const c = ['punch_right', 'punch_left', 'kick_right'][this.combo]; this.rig.play(c, this.rig.dur(c) / (this.combo === 2 ? .62 : .5), .05, .18);
    }
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading); this.onPunch?.(this.pos.x + fx * .9, this.pos.z + fz * .9, fx, fz);
  }
  update(dt, traffic, people) {
    const p = this.pos, k = this.keys;
    if (this.down > 0) { // knocked over: flung, lies a while, then gets up
      this.down -= dt; p.x += this.vel.x * dt; p.z += this.vel.z * dt; this.vel.multiplyScalar(1 - Math.min(1, 3 * dt)); resolve(p, .45, p.y); this.vy = 0; p.y = floorAt(p.x, p.z, p.y); this.grounded = true;
      const k = this.down <= 0 ? 0 : this.down < 1 ? this.down : Math.min(1, (3.6 - this.down) * 5); this.rig.g.rotation.x = -Math.PI / 2 * k; this.rig.g.position.y = .14 * k;
    } else if (this.ride || this.car || this.held || this.tram) { this.vel.set(0, 0, 0); this.vy = 0; this.edge = 0; this.grounded = true; if (this.car) p.y = 0; }
    else {
      const jm = Math.hypot(this.joy.x, this.joy.y), f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - this.joy.y, s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let mx = fx * f - fz * s, mz = fz * f + fx * s; const ml = Math.hypot(mx, mz);
      const sprint = k.ShiftLeft || k.ShiftRight || this.run, top = ml > .08 ? (sprint ? 9.5 : this.walk ? 1.9 : 5.9) * (jm > .05 ? Math.max(.36, Math.min(1, jm)) : 1) : 0;
      if (ml > .08) { mx /= ml; mz /= ml; this.heading = lerpA(this.heading, Math.atan2(mx, mz), Math.min(1, dt * 12)); }
      const acc = Math.min(1, dt * (ml > .08 ? 9 : 12)); this.vel.x += (mx * top - this.vel.x) * acc; this.vel.z += (mz * top - this.vel.z) * acc;
      p.x += this.vel.x * dt; p.z += this.vel.z * dt;
      if (k.Space && this.grounded) { this.vy = 6.4; this.grounded = false; }
      resolve(p, .45, p.y); traffic.push(p, .45); people?.push(p); this.couples?.push(p); this.police?.push(p); poles(p, .45); resolve(p, .45, p.y);
      // steps, plinths and kerbs: step up onto anything up to knee height, fall off edges
      const fl = floorAt(p.x, p.z, p.y);
      if (this.vy <= 0 && p.y <= fl + .02) { if (fl > p.y + .02 && this.grounded) this.lift = (this.lift || 0) + fl - p.y; p.y = fl; this.vy = 0; this.grounded = true; }
      else { this.vy -= 19 * dt; p.y = Math.max(fl, p.y + this.vy * dt); this.grounded = p.y <= fl; if (this.grounded) this.vy = 0; }
      this.edge = 0;
      if (this.zone) { const Z = this.zone; if (p.x < Z.x0) p.x = Z.x0; if (p.x > Z.x1) { p.x = Z.x1; this.edge = 1; } if (p.z < Z.z0) { p.z = Z.z0; this.edge = 1; } if (p.z > Z.z1) { p.z = Z.z1; this.edge = 1; } }
      else {
        // the Hooghly: only the bridge deck crosses it, and it is closed at the far end
        const bx = bankX(p.z) + 1.2;
        if (p.x < bx) {
          const ax = p.x - B.x, az = p.z - B.z, sn = Math.sin(B.ry), cs = Math.cos(B.ry), a = ax * B.dx + az * B.dz, l = ax * sn + az * cs;
          if (a > -2 && a < B.end + 1 && Math.abs(l) < 12) {
            if (a > B.end) { p.x -= B.dx * (a - B.end); p.z -= B.dz * (a - B.end); this.edge = 1; }
            if (Math.abs(l) > 10.4) { const e = l - Math.sign(l) * 10.4; p.x -= sn * e; p.z -= cs * e; }
          } else p.x = bx;
        }
        if (p.x > X1 - 120) { p.x = X1 - 120; this.edge = 1; } if (p.z < Z0 + 60) { p.z = Z0 + 60; this.edge = 1; } if (p.z > Z1 - 50) { p.z = Z1 - 50; this.edge = 1; }
      }
    }
    this.speed = this.down > 0 ? 0 : Math.hypot(this.vel.x, this.vel.z);
    this.lift = Math.max(0, (this.lift || 0) - dt * 4); // a step up is climbed over a moment, not in one frame
    this.root.position.copy(p); this.root.position.y -= this.lift; this.root.rotation.y = this.heading;
    animate(this.rig, this.speed, dt); this.tt += dt;
    if (this.punchT > 0) { this.punchT -= dt; if (!this.rig.play) { const k = Math.sin(Math.max(0, this.punchT) / .32 * Math.PI); this.rig.armL.rotation.x = -1.65 * k; this.rig.body.rotation.y += .35 * k; } } // drawn: punch with the right hand (armL: the figure faces +z, so its right is -x), right shoulder forward
    const st = Math.floor(this.rig.ph / PI); if (st !== this.stepN) { this.stepN = st; if (this.speed > .7 && this.grounded) this.onStep?.(this.speed > 6); }
    // orbit camera, pulled in when a wall is in the way
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp, tx = p.x, ty = p.y - this.lift + 1.6, tz = p.z;
    let d = this.dist;
    for (let t = .5; t <= this.dist; t += .5) if (solid(tx + dx * t, ty + dy * t, tz + dz * t)) { d = Math.max(.7, t - .6); break; }
    this.cd = d < this.cd ? d : this.cd + (d - this.cd) * Math.min(1, dt * 6);
    this.camera.position.set(tx + dx * this.cd, Math.max((this.ride || this.tram ? p.y : 0) + .35, ty + dy * this.cd), tz + dz * this.cd); this.camera.lookAt(tx, ty, tz);
  }
}
