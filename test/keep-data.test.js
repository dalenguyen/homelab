import test from 'node:test'
import assert from 'node:assert/strict'
import chapter from '../js/chapters/keep-data.js'

const run = (id, change = {}) => { const l = chapter.lessons.find(l => l.id === id); return l.run({ ...l.state, ...change }) }
const last = r => r.legs[0].hops.at(-1).to

test('mirror: survives one failed disk, not two', () => {
  assert.deepEqual(run('mirror').goals, [])
  assert.equal(run('mirror', { diskB: false }).ok, true)
  assert.deepEqual(run('mirror', { diskA: false }).goals, [0])
  for (const disk of ['diskA', 'diskB']) {
    const r = run('mirror', { layout: 'mirror', [disk]: false })
    assert.equal(r.ok, true)
    assert.deepEqual(r.goals, [1])
  }
  const r = run('mirror', { layout: 'mirror', diskA: false, diskB: false })
  assert.equal(r.ok, false)
  assert.deepEqual(r.goals, [2])
})
test('snapshot: brings back a deleted file, but is lost with the NAS', () => {
  assert.equal(run('snapshot', { event: 'deleted', snap: true }).ok, false)
  assert.deepEqual(run('snapshot', { event: 'deleted' }).goals, [0])
  assert.equal(run('snapshot', { event: 'deleted', from: 'snapshot' }).ok, false)
  assert.deepEqual(run('snapshot', { event: 'deleted', from: 'snapshot', snap: true }).goals, [1])
  for (const from of ['live', 'snapshot']) {
    const r = run('snapshot', { event: 'lost', from, snap: true })
    assert.equal(r.ok, false)
    assert.deepEqual(r.goals, [2])
  }
})
test('three-copies: each plan against each disaster', () => {
  const survives = (usbCopy, away) => ['deleted', 'lost', 'fire'].map(event => run('three-copies', { usbCopy, away, event }).ok)
  assert.deepEqual(survives(false, 'none'), [false, false, false])
  assert.deepEqual(survives(false, 'sync'), [false, true, true])
  assert.deepEqual(survives(false, 'backup'), [true, true, true])
  assert.deepEqual(survives(true, 'none'), [true, true, false])
  assert.deepEqual(survives(true, 'sync'), [true, true, true])
  assert.deepEqual(survives(true, 'backup'), [true, true, true])
})
test('three-copies: goals and the copy that is used', () => {
  assert.deepEqual(run('three-copies').goals, [0])
  assert.deepEqual(run('three-copies', { event: 'lost' }).goals, [1])
  assert.deepEqual(run('three-copies', { event: 'fire', away: 'backup' }).goals, [])
  assert.deepEqual(run('three-copies', { event: 'fire', usbCopy: true }).goals, [])
  const r = run('three-copies', { event: 'fire', usbCopy: true, away: 'backup' })
  assert.deepEqual(r.goals, [2])
  assert.equal(last(r), 'away')
  assert.equal(last(run('three-copies', { event: 'lost', usbCopy: true })), 'usb')
})
test('restore: the report hides what a restore shows', () => {
  assert.equal(new Set(['good', 'stopped', 'folder'].map(job => run('restore', { job }).msg)).size, 1)
  assert.deepEqual(run('restore').goals, [])
  assert.deepEqual(run('restore', { check: 'restore' }).goals, [0])
  assert.equal(run('restore', { check: 'restore' }).screen, '12 hours old')
  assert.equal(run('restore', { check: 'restore', every: 'week' }).screen, '4 days old')
  assert.deepEqual(run('restore', { check: 'restore', job: 'stopped' }).goals, [1])
  assert.deepEqual(run('restore', { check: 'restore', job: 'folder' }).goals, [2])
})
