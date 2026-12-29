import test from 'node:test'
import assert from 'node:assert/strict'
import chapter from '../js/chapters/reach-home.js'

const run = (id, change = {}) => { const l = chapter.lessons.find(l => l.id === id); return l.run({ ...l.state, ...change }) }
const end = r => r.legs.at(-1).hops.at(-1).to

test('forward: the router drops traffic until there is a rule', () => {
  assert.equal(end(run('forward')), 'router')
  assert.deepEqual(run('forward', { forward: true }).goals, [0])
  assert.equal(end(run('forward', { who: 'stranger' })), 'router')
})
test('forward: only the login stops a stranger', () => {
  assert.deepEqual(run('forward', { forward: true, who: 'stranger' }).goals, [1])
  assert.deepEqual(run('forward', { forward: true, who: 'stranger', login: true }).goals, [2])
  assert.equal(run('forward', { forward: true, login: true }).ok, true)
})
test('cgnat: a port forward needs a public address', () => {
  assert.deepEqual(run('cgnat').goals, [])
  const r = run('cgnat', { forward: true })
  assert.equal(end(r), 'provider')
  assert.deepEqual(r.goals, [0])
  assert.equal(end(run('cgnat', { address: 'own' })), 'router')
  assert.deepEqual(run('cgnat', { address: 'own', forward: true }).goals, [2])
})
test('cgnat: Tailscale gets in when it runs, and both devices connect outward first', () => {
  assert.equal(run('cgnat', { by: 'tailscale' }).ok, false)
  const r = run('cgnat', { by: 'tailscale', tailscale: true })
  assert.deepEqual(r.goals, [1])
  assert.deepEqual(r.legs.slice(0, 2).map(l => [l.hops[0].from, l.hops.at(-1).to]), [['server', 'internet'], ['laptop', 'internet']])
  assert.deepEqual(run('cgnat', { by: 'tailscale', tailscale: true, forward: true }).goals, [])
})
test('vpn: WireGuard needs a reachable UDP port, Tailscale does not', () => {
  assert.equal(end(run('vpn')), 'router')
  assert.deepEqual(run('vpn', { udp: true }).goals, [0])
  assert.equal(end(run('vpn', { udp: true, address: 'shared' })), 'provider')
  assert.equal(run('vpn', { vpn: 'tailscale' }).ok, true)
  assert.deepEqual(run('vpn', { vpn: 'tailscale', address: 'shared' }).goals, [2])
})
test('vpn: a stranger gets no answer', () => {
  const r = run('vpn', { udp: true, who: 'stranger' })
  assert.deepEqual(r.goals, [1])
  assert.equal(r.legs.length, 1)
  assert.equal(end(r), 'server')
})
test('proxy: each failure has its own error', () => {
  assert.equal(run('proxy').screen, 'Timed out')
  assert.deepEqual(run('proxy', { proxyOn: true }).goals, [0])
  assert.deepEqual(run('proxy', { proxyOn: true, name: 'photos' }).goals, [1])
  const r = run('proxy', { proxyOn: true, name: 'games' })
  assert.deepEqual(r.goals, [2])
  assert.equal(r.legs.some(l => l.hops.some(h => h.to === 'server')), false)
})
