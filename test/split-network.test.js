import test from 'node:test'
import assert from 'node:assert/strict'
import chapter from '../js/chapters/split-network.js'

const lesson = id => chapter.lessons.find(l => l.id === id)
const run = (id, change = {}) => { const l = lesson(id); return l.run({ ...l.state, ...change }) }
const path = leg => leg.hops.length ? [leg.hops[0].from, ...leg.hops.map(h => h.to)].join(' ') : ''

test('flat: the router cannot stop local traffic, the NAS can', () => {
  assert.deepEqual(run('flat').goals, [])
  for (const s of [{}, { rule: true }, { uplink: false }]) assert.equal(path(run('flat', s).legs[0]), 'camera switch nas')
  assert.deepEqual(run('flat', { rule: true }).goals, [0])
  assert.deepEqual(run('flat', { uplink: false }).goals, [1])
  assert.deepEqual(run('flat', { nasRule: true }).goals, [2])
  assert.equal(run('flat', { nasRule: true }).legs.length, 1)
  assert.equal(run('flat', { nasRule: true, from: 'laptop' }).ok, true)
})
test('vlans: same VLAN is switched, different VLANs are routed over one cable', () => {
  assert.equal(path(run('vlans').legs[0]), 'camera switch nas')
  const r = run('vlans', { camera: 30 })
  assert.equal(path(r.legs[0]), 'camera switch router switch nas')
  assert.equal(path(r.legs[1]), 'nas switch router switch camera')
  assert.equal(r.legs[0].hops.filter(h => h.cable === 'uplink').length, 2)
  assert.deepEqual(r.goals, [0])
  assert.equal(run('vlans', { camera: 30, uplink: false }).ok, false)
  assert.deepEqual(run('vlans', { camera: 30, uplink: false }).goals, [1])
  assert.deepEqual(run('vlans', { camera: 30, nas: 30, uplink: false }).goals, [2])
})
test('trunk: a VLAN needs to be on the trunk only to reach the router', () => {
  assert.equal(run('trunk').ok, true)
  assert.deepEqual(run('trunk').goals, [])
  assert.equal(path(run('trunk', { from: 'camera' }).legs[0]), 'camera switch')
  assert.deepEqual(run('trunk', { from: 'camera' }).goals, [0])
  assert.deepEqual(run('trunk', { from: 'camera', v30: true }).goals, [1])
  assert.deepEqual(run('trunk', { to: 'nas', v10: false }).goals, [2])
  assert.equal(path(run('trunk', { from: 'camera', to: 'nas', v30: true, v10: false }).legs[0]), 'camera switch router switch')
  assert.equal(run('trunk', { uplink: false }).ok, false)
})
test('firewall: first match wins, and replies need state', () => {
  assert.equal(run('firewall').ok, true)
  assert.deepEqual(run('firewall').goals, [])
  const blocked = run('firewall', { rules: 'block' })
  assert.equal(path(blocked.legs[0]), 'camera switch router')
  assert.deepEqual(blocked.goals, [0])
  assert.deepEqual(run('firewall', { rules: 'allow' }).goals, [2])
  assert.deepEqual(run('firewall', { rules: 'block', flow: 'laptop-camera' }).goals, [1])
  const noState = run('firewall', { rules: 'block', flow: 'laptop-camera', stateful: false })
  assert.equal(noState.ok, false)
  assert.equal(path(noState.legs[1]), 'camera switch router')
  assert.equal(run('firewall', { rules: 'block', flow: 'camera-laptop' }).ok, false)
})
test('split network: numbers', () => {
  const calc = (id, v) => lesson(id).math.calc(v).map(r => r[1])
  assert.deepEqual(calc('flat', { devices: 30, nets: 3 }), ['29 devices', '9 devices'])
  assert.deepEqual(calc('vlans', { prefix: 24 }), ['253', '256'])
  assert.deepEqual(calc('trunk', { size: 100, copies: 2, trunk: 1, port: 1 }), ['Trunk', '59 MB/s', '28 minutes'])
  assert.deepEqual(calc('firewall', { nets: 4, open: 3 }), ['12', '4', '10'])
})
