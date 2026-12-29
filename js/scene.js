import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makePart, inked, plug, COLORS } from './models.js'

const HOME = new THREE.Vector3(0.42, 0.72, 1).normalize()
const PACKET = { ask: 'orange', reply: 'green', refuse: 'red', dns: 'yellow' }

export function createScene(stage, { onPick, onCable }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  stage.prepend(renderer.domElement)
  renderer.domElement.setAttribute('role', 'img')
  renderer.domElement.setAttribute('aria-label', '3D view of the network. Use the labels to select a part.')

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, { enableDamping: true, minZoom: 0.6, maxZoom: 4, maxPolarAngle: Math.PI * 0.47 })

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfe0ee, 1.7))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(-7, 14, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, far: 40 })
  sun.shadow.normalBias = 0.04
  scene.add(sun)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: 0x0b2036, opacity: 0.26 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const grid = new THREE.GridHelper(80, 80, 0xffffff, 0xffffff)
  grid.material.transparent = true; grid.material.opacity = 0.22; grid.position.y = -0.01
  scene.add(floor, grid)

  const packet = inked(new THREE.BoxGeometry(0.46, 0.34, 0.46), 'orange')
  packet.visible = false
  scene.add(packet)

  let world, parts = {}, cables = {}, labels = [], bounds = new THREE.Box3()

  function drawCable(c, on) {
    if (c.group) { c.group.traverse(o => { if (o.isMesh) o.geometry.dispose() }); world.remove(c.group) }
    const end = (id, i) => {
      const { ports, group } = parts[id], { p, n } = ports[i]
      return { p: new THREE.Vector3(...p).add(group.position), n: new THREE.Vector3(...n) }
    }
    const A = end(c.a, c.pa), B = end(c.b, c.pb), y = 0.09
    const out = (e, d, h) => { const v = e.p.clone().addScaledVector(e.n, d); v.y = h ?? v.y; return v }
    const pts = [A.p, out(A, 0.4), out(A, 0.85, y), out(B, 0.85, y), out(B, 0.4), B.p]
    if (!on) { // Pulled out: the end lies on the floor, short of the port.
      const stop = out(A, 0.85, y).lerp(out(B, 1, y), 0.62)
      pts.splice(3, 3, out(A, 0.85, y).lerp(stop, 0.5).add(new THREE.Vector3(0, 0, 0.3)), stop)
    }
    c.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3)
    c.group = new THREE.Group()
    const tube = inked(new THREE.TubeGeometry(c.curve, 90, 0.085, 10), c.color, { edges: false, shell: 0.03 })
    c.group.add(tube)
    for (const t of [0, 1]) {
      const p = plug(), dir = c.curve.getTangentAt(t)
      p.position.add(c.curve.getPointAt(t)); p.rotation.y = Math.atan2(dir.x, dir.z)
      c.group.add(p)
    }
    c.group.userData.cable = c.id
    c.on = on
    world.add(c.group)
  }

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h)
    const dir = HOME, right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right)
    const mid = bounds.getCenter(new THREE.Vector3())
    let x = 0, y = 0
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).sub(mid)
      x = Math.max(x, Math.abs(v.dot(right))); y = Math.max(y, Math.abs(v.dot(up)))
    }
    const half = Math.max(y * 1.18, x * 1.06 * h / w)
    Object.assign(camera, { left: -half * w / h, right: half * w / h, top: half, bottom: -half })
    camera.updateProjectionMatrix()
  }
  function reset() {
    bounds.getCenter(controls.target)
    camera.position.copy(controls.target).addScaledVector(HOME, 40)
    camera.zoom = 1
    fit(); controls.update()
  }
  function view(kind) {
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    if (kind === 'left') s.theta -= Math.PI / 8
    if (kind === 'right') s.theta += Math.PI / 8
    if (kind === 'top') { s.phi = 0.01; s.theta = 0 }
    if (kind === 'in' || kind === 'out') { camera.zoom = THREE.MathUtils.clamp(camera.zoom * (kind === 'in' ? 1.25 : 0.8), 0.6, 4); camera.updateProjectionMatrix() }
    if (kind === 'reset') return reset()
    camera.position.setFromSpherical(s).add(controls.target)
    controls.update()
  }

  function load(lesson, state) {
    if (world) { world.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose() }); scene.remove(world) }
    labels.forEach(l => l.el.remove())
    world = new THREE.Group(); parts = {}; cables = {}; labels = []; packet.visible = false
    scene.add(world)
    for (const [id, p] of Object.entries(lesson.parts)) {
      const m = parts[id] = makePart(p.type)
      m.group.position.set(p.at[0], 0, p.at[1])
      m.group.userData.part = id
      world.add(m.group)
    }
    world.updateMatrixWorld(true)
    bounds.setFromObject(world)
    for (const [id, p] of Object.entries(lesson.parts)) {
      const el = document.createElement('button')
      el.className = 'tag'; el.textContent = p.label
      el.onclick = () => onPick(id)
      stage.append(el)
      const b = new THREE.Box3().setFromObject(parts[id].group)
      labels.push({ id, el, pos: new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.1, id === 'laptop' ? b.min.z : (b.min.z + b.max.z) / 2) })
    }
    for (const [id, c] of Object.entries(lesson.cables)) cables[id] = { ...c, id }
    update(state); reset()
  }
  function update(state) {
    for (const p of Object.values(parts)) p.update?.(state)
    for (const c of Object.values(cables)) { const on = state[c.id] !== false; if (c.on !== on) drawCable(c, on) }
  }
  function movePacket(hop, f, kind) {
    if (!hop) { packet.visible = false; return }
    const c = cables[hop.cable]
    packet.visible = true
    packet.material.color.set(COLORS[PACKET[kind]])
    packet.position.copy(c.curve.getPointAt(hop.from === c.a ? f : 1 - f))
    packet.position.y += 0.28
  }

  // A click selects a part or toggles a cable. A drag only moves the camera.
  const ray = new THREE.Raycaster(), down = new THREE.Vector2()
  const hit = e => {
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera)
    let o = ray.intersectObject(world, true)[0]?.object
    while (o && !o.userData.part && !o.userData.cable) o = o.parent
    return o?.userData
  }
  renderer.domElement.addEventListener('pointerdown', e => down.set(e.clientX, e.clientY))
  renderer.domElement.addEventListener('pointerup', e => {
    if (down.distanceTo({ x: e.clientX, y: e.clientY }) > 5) return
    const u = hit(e)
    if (u?.part) onPick(u.part)
    if (u?.cable) onCable(u.cable)
  })

  const sizeWatch = new ResizeObserver(fit)
  sizeWatch.observe(stage)
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const v = new THREE.Vector3()
  renderer.setAnimationLoop(t => {
    controls.update()
    if (!still.matches) for (const p of Object.values(parts)) p.tick?.(t / 1000)
    renderer.render(scene, camera)
    for (const l of labels) {
      v.copy(l.pos).project(camera)
      l.el.style.transform = `translate(${(v.x + 1) / 2 * stage.clientWidth}px, ${(1 - v.y) / 2 * stage.clientHeight}px) translate(-50%, calc(-100% - 22px))`
    }
  })

  return {
    load, update, view, movePacket,
    screen: (text, tone) => parts.laptop.screen.redraw(text, tone),
    select: id => labels.forEach(l => l.el.classList.toggle('on', l.id === id)),
  }
}
