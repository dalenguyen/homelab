import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons } from '../js/lessons.js'
import { copyRate, duration } from '../js/network.js'

const run = (id, change = {}) => { const l = lessons.find(l => l.id === id); return l.run({ ...l.state, ...change }) }
const visited = r => new Set(r.legs.flatMap(l => l.hops.flatMap(h => [h.from, h.to])))

test('online: needs both cables and the router', () => {
  assert.equal(run('online').ok, false)
  assert.equal(run('online').legs[0].hops.length, 0)
  assert.deepEqual(run('online', { lan: true }).goals, [1])
  assert.deepEqual(run('online', { lan: true, wan: true, routerOn: false }).goals, [2])
  assert.equal(run('online', { lan: true, wan: true }).ok, true)
})
test('switch: local copy avoids the router and survives its loss', () => {
  const r = run('switch', { uplink: false })
  assert.deepEqual(r.goals, [0, 1])
  assert.equal(visited(r).has('router'), false)
  assert.equal(run('switch', { uplink: false, target: 'internet' }).ok, false)
})
test('switch: slowest port sets the speed', () => {
  assert.deepEqual(run('switch', { lapSpeed: 2.5 }).goals, [0])
  assert.deepEqual(run('switch', { lapSpeed: 2.5, nasSpeed: 2.5 }).goals, [0, 2])
})
test('server: refused and timeout are different', () => {
  assert.equal(run('server').screen, 'Refused')
  assert.equal(run('server', { serverOn: false }).screen, 'Timed out')
  assert.equal(run('server', { media: true }).ok, true)
  assert.equal(run('server', { media: true, port: 'photos' }).ok, false)
})
test('dns: name, address and stale record', () => {
  assert.equal(run('dns').screen, 'Name not found')
  assert.deepEqual(run('dns', { record: '20' }).goals, [0])
  assert.equal(run('dns', { record: '20', dnsOn: false }).ok, false)
  assert.deepEqual(run('dns', { dnsOn: false, by: 'address' }).goals, [1])
  assert.equal(run('dns', { record: '20', ip: '37' }).screen, 'Timed out')
  assert.deepEqual(run('dns', { record: '37', ip: '37' }).goals, [0, 2])
})
test('adblock: needs the box, a list and sometimes an exception', () => {
  const box = (change = {}) => run('adblock', { resolver: 'box', ...change })
  assert.deepEqual(run('adblock', { list: 'ads' }).goals, [])
  assert.equal(visited(run('adblock', { list: 'ads' })).has('dns'), false)
  assert.equal(run('adblock', { dnsOn: false }).ok, true)
  assert.deepEqual(box().goals, [])
  assert.deepEqual(box({ list: 'ads' }).goals, [0])
  assert.equal(box({ list: 'strict' }).screen, 'Video missing')
  assert.deepEqual(box({ list: 'strict', allow: true }).goals, [0, 1])
  assert.deepEqual(box({ list: 'ads', dnsOn: false }).goals, [2])
  assert.equal(visited(box({ dnsOn: false })).has('internet'), false)
})
test('lesson ids are unique, because progress is saved by id', () => {
  assert.equal(new Set(lessons.map(l => l.id)).size, lessons.length)
})
test('every goal has a hint that completes it', () => {
  for (const l of lessons) {
    assert.equal(l.hints.length, l.goals.length, l.id)
    const keys = l.controls.flatMap(g => g.slice(1)).map(c => c.toggle || c.choice)
    l.hints.forEach((h, i) => {
      for (const k of Object.keys(h)) assert.ok(keys.includes(k), `${l.id} has no control for ${k}`)
      assert.ok(l.run({ ...l.state, ...h }).goals.includes(i), `${l.id} hint ${i + 1}`)
    })
  }
})
test('every failure has a message', () => {
  for (const l of lessons) {
    let states = [{}]
    for (const [k, v] of Object.entries(l.state)) {
      const opts = typeof v === 'boolean' ? [true, false] : l.controls.flatMap(g => g.slice(1)).find(c => c.choice === k).options.map(o => o[0])
      states = states.flatMap(s => opts.map(o => ({ ...s, [k]: o })))
    }
    for (const s of states) assert.ok(l.run(s).msg, `${l.id} ${JSON.stringify(s)}`)
  }
})
test('numbers', () => {
  assert.equal(copyRate(1), 117.5)
  assert.equal(duration(50 * 8000 / 500), '13 minutes')
})
