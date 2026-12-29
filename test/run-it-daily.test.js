import test from 'node:test'
import assert from 'node:assert/strict'
import chapter from '../js/chapters/run-it-daily.js'

const run = (id, change = {}) => { const l = chapter.lessons.find(l => l.id === id); return l.run({ ...l.state, ...change }) }
const visited = r => new Set(r.legs.flatMap(l => l.hops.flatMap(h => [h.from, h.to])))
const all = { upsServer: true, upsSwitch: true, upsNet: true }

test('no start state finishes a goal', () => {
  for (const l of chapter.lessons) assert.deepEqual(run(l.id).goals, [], l.id)
})
test('containers: only a volume survives an update', () => {
  assert.equal(run('containers').ok, true)
  assert.deepEqual(run('containers', { task: 'update' }).goals, [0])
  assert.deepEqual(run('containers', { task: 'update', data: 'volume' }).goals, [1])
})
test('containers: going back needs a backup of the volume', () => {
  assert.equal(run('containers', { task: 'rollback', data: 'volume' }).screen, 'Refused')
  assert.deepEqual(run('containers', { task: 'rollback', data: 'volume', backup: true }).goals, [2])
  assert.equal(run('containers', { task: 'rollback', backup: true }).ok, false)
})
test('vms: a kernel crash stops one VM, but all containers', () => {
  assert.deepEqual(run('vms', { crash: 'kernel' }).goals, [0])
  assert.equal(run('vms', { crash: 'kernel', open: 'media' }).screen, 'Timed out')
  assert.deepEqual(run('vms', { crash: 'kernel', layout: 'containers' }).goals, [1])
})
test('vms: an app crash stops one app, a host crash stops all', () => {
  for (const layout of ['vms', 'containers']) {
    assert.equal(run('vms', { layout, crash: 'app' }).ok, true)
    assert.equal(run('vms', { layout, crash: 'app', open: 'media' }).screen, 'Refused')
    for (const open of ['photos', 'media']) assert.equal(run('vms', { layout, crash: 'host', open }).ok, false)
  }
  assert.deepEqual(run('vms', { crash: 'host' }).goals, [2])
})
test('power: every device on the path needs the UPS', () => {
  assert.deepEqual(run('power', { upsServer: true, upsSwitch: true }).goals, [0])
  assert.deepEqual(run('power', { upsServer: true }).goals, [1])
  assert.equal(run('power', { upsSwitch: true, target: 'internet' }).ok, false)
  assert.equal(run('power', { upsSwitch: true, upsNet: true, target: 'internet' }).ok, true)
})
test('power: less load lasts longer', () => {
  assert.equal(run('power', { ...all, after: 40 }).ok, false)
  assert.equal(run('power', { ...all, upsNet: false, after: 40 }).ok, true)
})
test('power: a clean shutdown comes before the battery is empty', () => {
  assert.deepEqual(run('power', { ...all, after: 40, shutdown: true }).goals, [2])
  assert.deepEqual(run('power', { ...all, after: 40 }).goals, [])
  assert.deepEqual(run('power', { ...all, after: 10, shutdown: true }).goals, [0])
  assert.deepEqual(run('power', { after: 60, shutdown: true }).goals, [])
})
test('monitor: it fails with the server that it runs on', () => {
  assert.equal(run('monitor').ok, true)
  assert.deepEqual(run('monitor', { serverOn: false }).goals, [0])
  assert.deepEqual(run('monitor', { serverOn: false, monitorOn: true }).goals, [1])
})
test('monitor: only an outside service can report a dead internet line', () => {
  const silent = run('monitor', { street: false, monitorOn: true })
  assert.equal(silent.ok, false)
  assert.equal(visited(silent).has('internet'), false)
  assert.deepEqual(run('monitor', { street: false, heartbeat: true }).goals, [2])
  assert.equal(run('monitor', { serverOn: false, heartbeat: true }).ok, true)
})
