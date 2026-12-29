import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const INK = 0x14213a
export const COLORS = {
  white: 0xf7f7f2, grey: 0xb9c0c6, dark: 0x39445a, black: 0x1f2a40, orange: 0xff6a2b, yellow: 0xffc62e,
  blue: 0x2457d6, red: 0xe23d3d, fibre: 0xf7f7f2, green: 0x25b36b, sea: 0x4aa3df, wood: 0xd9a066, off: 0x5b6577,
}
const ramp = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat)
ramp.needsUpdate = true
export const paint = color => new THREE.MeshToonMaterial({ color: COLORS[color] ?? color, gradientMap: ramp })
const lineMat = new LineMaterial({ color: INK, linewidth: 2 })
const hullMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })

// A shape with ink lines: hard edges as lines, and the silhouette as a slightly larger shell behind it.
export function inked(geo, color, { edges = true, shell = 0.035 } = {}) {
  const mesh = new THREE.Mesh(geo, paint(color))
  mesh.castShadow = mesh.receiveShadow = true
  let hull = geo.clone()
  hull.deleteAttribute('normal'); hull.deleteAttribute('uv')
  hull = mergeVertices(hull, 1e-3)
  hull.computeVertexNormals()
  const p = hull.attributes.position, n = hull.attributes.normal
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * shell, p.getY(i) + n.getY(i) * shell, p.getZ(i) + n.getZ(i) * shell)
  mesh.add(new THREE.Mesh(hull, hullMat))
  if (edges) mesh.add(new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, 35)), lineMat))
  return mesh
}
const at = (o, x, y, z) => (o.position.set(x, y, z), o)
// Box with rounded vertical corners. y is the bottom.
function box(w, h, d, color, x = 0, y = 0, z = 0, r = 0.14) {
  const s = new THREE.Shape(), a = w / 2, b = d / 2
  r = Math.min(r, a * 0.9, b * 0.9)
  s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b)
    .lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b)
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 })
  g.rotateX(-Math.PI / 2)
  return at(inked(g, color), x, y, z)
}
const rod = (r, h, color, x, y, z) => at(inked(new THREE.CylinderGeometry(r, r, h, 24), color), x, y + h / 2, z)
function plate(w, h, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: COLORS[color] }))
  return at(m, x, y, z)
}
const led = (x, y, z) => plate(0.14, 0.14, 'green', x, y, z)
const port = (x, y, z) => at(new THREE.Group().add(plate(0.34, 0.3, 'black', 0, 0, 0), plate(0.18, 0.06, 'yellow', 0, -0.09, 0.005)), x, y, z)

function textPlane(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = Math.round(512 * h / w)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
  m.redraw = (...a) => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height, ...a); tex.needsUpdate = true }
  return m
}
const word = (w, h, text, color = '#14213a') => {
  const m = textPlane(w, h, (x, W, H) => { x.fillStyle = color; x.font = `700 ${H * 0.8}px Barlow, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2, W) })
  m.redraw()
  return m
}

// Each builder returns { group, ports, update(state) }. A port has a position and the direction its cable leaves.
const front = (x, y, z) => ({ p: [x, y, z], n: [0, 0, 1] })
const build = {
  internet() {
    const g = new THREE.Group()
    g.add(rod(0.85, 0.3, 'dark', 0, 0, 0), rod(0.13, 0.6, 'grey', 0, 0.3, 0))
    const ball = at(inked(new THREE.SphereGeometry(1.15, 32, 20), 'sea', { edges: false }), 0, 1.95, 0)
    const ring = (r, y, tilt) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 48), new THREE.MeshBasicMaterial({ color: INK })); t.position.y = y; t.rotation.set(tilt ? 0 : Math.PI / 2, tilt || 0, 0); return t }
    ball.add(ring(1.16, 0), ring(0.95, 0.66), ring(0.95, -0.66), ring(1.16, 0, 0.01), ring(1.16, 0, Math.PI / 3), ring(1.16, 0, -Math.PI / 3))
    g.add(ball)
    return { group: g, ports: [front(0, 0.15, 0.85)], tick: t => { ball.rotation.y = t * 0.25 } }
  },
  // The same globe with three ports, for lessons where more than one thing connects to it.
  web: () => ({ ...build.internet(), ports: [-0.5, 0, 0.5].map(x => front(x, 0.15, x ? 0.69 : 0.85)) }),
  stranger() {
    const g = new THREE.Group()
    g.add(box(1.5, 0.5, 1.3, 'black', 0, 0.08), box(0.3, 0.3, 0.3, 'dark', 0, 0.58), box(1.8, 1.3, 0.2, 'black', 0, 0.85, 0, 0.05))
    g.add(plate(1.6, 1.1, 'red', 0, 1.5, 0.11), at(word(0.8, 0.8, '?', '#f7f7f2'), 0, 1.5, 0.12))
    return { group: g, ports: [{ p: [-0.75, 0.33, 0], n: [-1, 0, 0] }] }
  },
  provider() {
    const g = new THREE.Group()
    g.add(box(1.8, 2.5, 1.2, 'grey', 0, 0.1), box(1.6, 0.12, 1, 'black'), port(-0.4, 0.45, 0.61), port(0.4, 0.45, 0.61), at(word(1.5, 0.32, 'PROVIDER'), 0, 2.25, 0.61))
    for (const y of [1, 1.35, 1.7]) g.add(plate(1.4, 0.22, 'dark', 0, y, 0.61), led(-0.55, y, 0.62), led(-0.3, y, 0.62))
    return { group: g, ports: [front(-0.4, 0.45, 0.61), front(0.4, 0.45, 0.61)] }
  },
  proxy() {
    const g = new THREE.Group()
    g.add(box(2, 0.7, 1.4, 'green', 0, 0.08), box(1.8, 0.1, 1.2, 'black'), port(-0.5, 0.42, 0.71), port(0.5, 0.42, 0.71))
    const w = at(word(1.4, 0.42, 'PROXY', '#ffffff'), 0, 0.79, 0); w.rotation.x = -Math.PI / 2
    const l = led(0, 0.42, 0.71); g.add(w, l)
    return { group: g, ports: [front(-0.5, 0.42, 0.71), front(0.5, 0.42, 0.71)], update: s => l.material.color.set(COLORS[s.proxyOn ? 'yellow' : 'off']) }
  },
  modem() {
    const g = new THREE.Group()
    g.add(box(1.7, 1.9, 0.9, 'white', 0, 0.12), box(1.9, 0.14, 1.1, 'dark'), port(-0.4, 0.45, 0.46), port(0.4, 0.45, 0.46), at(word(1, 0.3, 'FIBRE'), 0, 1.6, 0.46))
    for (const x of [-0.4, 0, 0.4]) g.add(led(x, 1.2, 0.46))
    return { group: g, ports: [front(-0.4, 0.45, 0.46), front(0.4, 0.45, 0.46)] }
  },
  router() {
    const g = new THREE.Group(), leds = []
    g.add(box(2.7, 0.6, 1.6, 'white', 0, 0.08), box(2.5, 0.1, 1.4, 'dark'))
    for (const x of [-1.05, 1.05]) { const a = rod(0.07, 1.7, 'dark', x, 0.68, -0.6); a.rotation.z = -x * 0.14; g.add(a) }
    const xs = [-0.95, -0.4, 0.1, 0.6]
    xs.forEach(x => g.add(port(x, 0.32, 0.81)))
    for (const x of [-0.3, 0, 0.3]) { const l = led(x, 0.69, 0.4); l.rotation.x = -Math.PI / 2; leds.push(l); g.add(l) }
    const w = at(word(1.3, 0.34, 'ROUTER'), 0, 0.69, -0.05); w.rotation.x = -Math.PI / 2; g.add(w)
    return { group: g, ports: xs.map(x => front(x, 0.32, 0.81)), update: s => leds.forEach(l => l.material.color.set(COLORS[s.routerOn === false ? 'off' : 'green'])) }
  },
  switch() {
    const g = new THREE.Group()
    g.add(box(3.1, 0.62, 1.4, 'dark', 0, 0.06), box(2.8, 0.08, 1.2, 'black'))
    const xs = [-1.2, -0.72, -0.24, 0.24, 0.72, 1.2]
    xs.forEach(x => g.add(port(x, 0.3, 0.71), led(x, 0.56, 0.71)))
    const w = at(word(1.5, 0.38, 'SWITCH', '#f7f7f2'), 0, 0.69, 0); w.rotation.x = -Math.PI / 2; g.add(w)
    return { group: g, ports: xs.map(x => front(x, 0.3, 0.71)) }
  },
  laptop() {
    const g = new THREE.Group()
    g.add(box(2.9, 0.18, 1.9, 'grey', 0, 0.02, 0))
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) { const k = plate(0.19, 0.15, 'dark', -1.08 + c * 0.24, 0.205, -0.55 + r * 0.22); k.rotation.x = -Math.PI / 2; g.add(k) }
    const pad = plate(0.8, 0.45, 'white', 0, 0.205, 0.62); pad.rotation.x = -Math.PI / 2; g.add(pad)
    const lid = new THREE.Group()
    lid.add(box(2.9, 1.9, 0.12, 'dark', 0, 0, 0, 0.05))
    const screen = textPlane(2.66, 1.66, (x, W, H, text, tone) => {
      x.fillStyle = { ok: '#25b36b', bad: '#e23d3d', idle: '#dfeaf2' }[tone]; x.fillRect(0, 0, W, H)
      x.fillStyle = tone === 'idle' ? '#14213a' : '#fff'; x.font = '700 62px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2, W - 40)
    })
    screen.position.set(0, 0.95, 0.07); screen.redraw('Ready', 'idle')
    lid.add(screen); lid.position.set(0, 0.2, -0.9); lid.rotation.x = -0.22
    g.add(lid)
    return { group: g, ports: [{ p: [-1.45, 0.12, -0.5], n: [-1, 0, 0] }, { p: [1.45, 0.12, -0.5], n: [1, 0, 0] }], screen }
  },
  camera() {
    const g = new THREE.Group()
    g.add(box(1.5, 0.6, 1.2, 'white', 0, 0.08), box(1.3, 0.1, 1, 'dark'), port(-0.3, 0.38, 0.61), led(0.4, 0.38, 0.61), rod(0.12, 0.6, 'grey', 0, 0.68, 0))
    const head = at(new THREE.Group().add(box(1, 0.8, 1.3, 'white')), 0, 1.25, 0.1)
    for (const [r, d, color, z] of [[0.3, 0.16, 'black', 0.7], [0.15, 0.06, 'sea', 0.8]]) { const lens = rod(r, d, color, 0, 0.4 - d / 2, z); lens.rotation.x = Math.PI / 2; head.add(lens) }
    g.add(head)
    return { group: g, ports: [front(-0.3, 0.38, 0.61)] }
  },
  nas() {
    const g = new THREE.Group()
    g.add(box(2.2, 2.3, 1.8, 'dark', 0, 0.1))
    for (const x of [-0.72, -0.24, 0.24, 0.72]) g.add(box(0.42, 1.35, 0.12, 'grey', x, 0.85, 0.92, 0.03), led(x, 2.0, 0.985), plate(0.2, 0.08, 'black', x, 1.05, 0.985))
    g.add(port(0, 0.42, 0.91), at(word(0.6, 0.3, 'NAS', '#f7f7f2'), -0.68, 0.45, 0.91))
    return { group: g, ports: [front(0, 0.42, 0.91)] }
  },
  mirrorNas() {
    const g = new THREE.Group()
    g.add(box(2.4, 2.5, 1.8, 'dark', 0, 0.1), port(-0.5, 0.42, 0.91), port(0.5, 0.42, 0.91))
    const disks = [-0.55, 0.55].map((x, i) => {
      const body = box(0.95, 1.2, 0.12, 'grey', x, 0.8, 0.92, 0.03), light = led(x, 2.12, 0.985), photo = plate(0.55, 0.4, 'blue', x, 1.25, 0.99)
      g.add(body, light, photo, at(word(0.8, 0.24, `DISK ${i + 1}`), x, 1.75, 0.99))
      return { body, light, photo }
    })
    const snap = box(1.9, 0.3, 1.2, 'sea', 0, 2.62, 0, 0.08)
    snap.add(at(word(1.6, 0.24, 'SNAPSHOT'), 0, 0.15, 0.62)); g.add(snap)
    return { group: g, ports: [front(-0.5, 0.42, 0.91), front(0.5, 0.42, 0.91)], update(s) {
      const lost = s.event === 'lost' || s.event === 'fire'
      snap.visible = !!s.snap && !lost
      disks.forEach((d, i) => {
        const failed = lost || s[i ? 'diskB' : 'diskA'] === false, empty = i === 1 && s.layout === 'single'
        d.body.material.color.set(COLORS[failed ? 'red' : empty ? 'off' : 'grey'])
        d.light.material.color.set(COLORS[failed ? 'red' : empty ? 'off' : 'green'])
        d.photo.visible = !failed && !empty && s.event !== 'deleted'
      })
    } }
  },
  usbDisk() {
    const g = new THREE.Group(), body = box(1.5, 0.5, 1.2, 'white', 0, 0.05), light = led(0.5, 0.32, 0.61)
    const w = at(word(0.9, 0.42, 'USB'), 0, 0.56, 0); w.rotation.x = -Math.PI / 2
    g.add(body, light, w, port(-0.2, 0.3, 0.61))
    return { group: g, ports: [front(-0.2, 0.3, 0.61)], update(s) {
      const lost = s.event === 'fire', used = s.usbCopy !== false
      body.material.color.set(COLORS[lost ? 'red' : used ? 'white' : 'off'])
      light.material.color.set(COLORS[lost ? 'red' : used ? 'green' : 'off'])
    } }
  },
  offsite() {
    const g = new THREE.Group(), light = led(0.6, 0.45, 0.76)
    g.add(box(2.2, 1.7, 1.5, 'white', 0, 0.05), box(2.5, 0.22, 1.8, 'blue', 0, 1.75), port(-0.5, 0.45, 0.76), light, at(word(1.7, 0.36, 'OFF-SITE'), 0, 1.35, 0.76))
    for (const x of [-0.6, 0, 0.6]) g.add(plate(0.36, 0.26, 'sea', x, 0.95, 0.76))
    return { group: g, ports: [front(-0.5, 0.45, 0.76)], update: s => light.material.color.set(COLORS[{ backup: 'green', sync: 'yellow' }[s.away] || 'off']) }
  },
  server() {
    const g = new THREE.Group()
    g.add(box(2.6, 0.95, 2, 'white', 0, 0.08), box(2.4, 0.1, 1.8, 'dark'), port(-0.7, 0.5, 1.01))
    for (const y of [0.35, 0.5, 0.65]) g.add(plate(0.9, 0.05, 'dark', 0.2, y, 1.01))
    const power = led(1, 0.5, 1.01); g.add(power)
    const app = (x, name) => { const b = box(1, 0.75, 1, 'off', x, 1.06, 0, 0.08); const w = at(word(0.85, 0.24, name, '#f7f7f2'), 0, 0.38, 0.51); b.add(w); g.add(b); return b }
    const media = app(-0.6, 'MEDIA'), photos = app(0.6, 'PHOTOS')
    return { group: g, ports: [front(-0.7, 0.5, 1.01)], update(s) {
      const on = s.serverOn !== false
      power.material.color.set(COLORS[on ? 'green' : 'off'])
      media.material.color.set(COLORS[on && s.media ? 'orange' : 'off'])
      photos.material.color.set(COLORS[on && s.photos ? 'blue' : 'off'])
    } }
  },
  containers() {
    const g = new THREE.Group()
    g.add(box(3, 0.6, 2, 'white', 0, 0.08), box(2.8, 0.1, 1.8, 'dark'), port(-1, 0.38, 1.01), led(1.2, 0.38, 1.01))
    const app = box(1.4, 1.2, 1.2, 'orange', -0.65, 0.7, 0, 0.05), inside = box(1, 0.42, 0.1, 'off', 0, 0.14, 0.62, 0.03), volume = rod(0.55, 0.85, 'off', 0.8, 0.7, 0)
    app.add(at(word(1.2, 0.3, 'PHOTO APP'), 0, 0.88, 0.62), inside)
    inside.add(at(word(0.8, 0.26, 'PHOTOS', '#f7f7f2'), 0, 0.21, 0.07))
    volume.add(at(word(0.66, 0.22, 'VOLUME', '#f7f7f2'), 0, 0, 0.57))
    g.add(app, volume)
    return { group: g, ports: [front(-1, 0.38, 1.01)], update(s) {
      inside.material.color.set(COLORS[s.data === 'inside' ? 'blue' : 'off'])
      volume.material.color.set(COLORS[s.data === 'volume' ? 'blue' : 'off'])
    } }
  },
  vmhost() {
    const g = new THREE.Group()
    const kernel = (w, d, name, ...pos) => { const b = box(w, 0.36, d, 'blue', ...pos, 0.05); b.add(at(word(w * 0.85, 0.24, name, '#f7f7f2'), 0, 0.18, d / 2 + 0.01)); return b }
    const host = kernel(3, 2, 'HOST KERNEL', 0, 0.7, 0)
    g.add(box(3, 0.6, 2, 'white', 0, 0.08), box(2.8, 0.1, 1.8, 'dark'), port(-1, 0.38, 1.01), host)
    const app = (x, name) => {
      const own = kernel(1.3, 1.3, 'VM KERNEL', x, 1.08, 0), b = box(1.3, 0.75, 1.3, 'orange', x, 1.08, 0, 0.05)
      b.add(at(word(1, 0.28, name, '#f7f7f2'), 0, 0.38, 0.66)); g.add(own, b)
      return { own, b }
    }
    const media = app(-0.75, 'MEDIA'), photos = app(0.75, 'PHOTOS')
    return { group: g, ports: [front(-1, 0.38, 1.01)], update(s) {
      const vms = s.layout === 'vms', dead = s.crash === 'host' || s.crash === 'kernel' && !vms
      host.material.color.set(COLORS[dead ? 'red' : 'blue'])
      for (const a of [media, photos]) {
        a.own.visible = vms; a.b.position.y = vms ? 1.46 : 1.08
        a.own.material.color.set(COLORS[dead ? 'off' : a === media && s.crash === 'kernel' ? 'red' : 'blue'])
        a.b.material.color.set(COLORS[dead || a === media && s.crash === 'kernel' ? 'off' : a === media && s.crash === 'app' ? 'red' : 'orange'])
      }
    } }
  },
  ups() {
    const g = new THREE.Group()
    g.add(box(1.9, 2, 1.9, 'dark', 0, 0.1), box(1.7, 0.1, 1.7, 'black'), at(word(1.2, 0.5, 'UPS', '#f7f7f2'), 0, 1.75, 0.96))
    const lights = Object.entries({ upsServer: 'SERVER', upsSwitch: 'SWITCH', upsNet: 'ROUTER' }).map(([key, name], i) => {
      const y = 1.25 - i * 0.38, l = led(-0.65, y, 0.96)
      g.add(l, at(word(1, 0.28, name, '#f7f7f2'), 0.12, y, 0.96))
      return [key, l]
    })
    return { group: g, ports: [], update: s => lights.forEach(([key, l]) => l.material.color.set(COLORS[s[key] ? 'green' : 'off'])) }
  },
  monitor() {
    const g = new THREE.Group()
    const screen = textPlane(1.3, 0.75, (x, W, H, on) => {
      x.fillStyle = on ? '#14213a' : '#5b6577'; x.fillRect(0, 0, W, H)
      if (!on) return
      x.strokeStyle = '#25b36b'; x.lineWidth = 22; x.lineJoin = 'round'; x.beginPath()
      for (const [a, b] of [[0.06, 0.5], [0.32, 0.5], [0.42, 0.2], [0.56, 0.8], [0.66, 0.5], [0.94, 0.5]]) x.lineTo(a * W, b * H)
      x.stroke()
    })
    g.add(box(1.6, 1.6, 1, 'white', 0, 0.08), box(1.4, 0.1, 0.8, 'dark'), port(0, 0.38, 0.51), at(screen, 0, 1.12, 0.51))
    return { group: g, ports: [front(0, 0.38, 0.51)], update: s => screen.redraw(s.monitorOn) }
  },
  dns() {
    const g = new THREE.Group()
    g.add(box(1.7, 0.6, 1.3, 'red', 0, 0.08), box(1.5, 0.1, 1.1, 'black'), port(-0.35, 0.38, 0.66))
    const w = at(word(0.95, 0.42, 'DNS', '#ffffff'), 0, 0.69, 0); w.rotation.x = -Math.PI / 2
    const l = led(0.45, 0.38, 0.66); g.add(w, l)
    return { group: g, ports: [front(-0.35, 0.38, 0.66)], update: s => l.material.color.set(COLORS[s.dnsOn ? 'green' : 'off']) }
  },
}
export const makePart = type => build[type]()
export const plug = () => box(0.24, 0.22, 0.4, 'white', 0, -0.11, 0, 0.04)
