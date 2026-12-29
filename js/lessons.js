// Lesson data and pure network logic. No DOM and no 3D here.

const PARTS = {
  internet: ['Internet', 'Every network outside your home. A website is a computer somewhere out there.'],
  modem: ['Fibre box', 'Your provider\'s box. It turns the signal from the street into Ethernet. Some homes have a cable modem, or one box that is also the router.'],
  router: ['Router', 'Joins your home network to the internet. It gives each device a private address (DHCP) and shares one public address between all of them (NAT).'],
  switch: ['Switch', 'Adds more network ports. It learns which device is on which port, then sends each frame only where it must go.'],
  laptop: ['Laptop', 'The client: the machine that asks for things. Its screen shows the result of your last try.'],
  nas: ['NAS', 'Network attached storage: a small computer full of disks that shares files with the other devices.'],
  server: ['Server', 'A computer that stays on and answers requests. A used mini PC is enough for a first homelab.'],
  dns: ['DNS box', 'A small computer that turns names into addresses. Pi-hole and AdGuard Home are common choices.'],
}
const part = (type, at, d) => ({ type, label: PARTS[type][0], info: PARTS[type][1], at, d })

// Follow the cables from one part to another. Stop at the first thing that is off or unplugged.
export function walk(lesson, s, from, to) {
  const queue = [[from, []]], seen = new Set([from])
  let route = []
  while (queue.length) {
    const [at, hops] = queue.shift()
    if (at === to) { route = hops; break }
    for (const [id, c] of Object.entries(lesson.cables)) {
      const next = c.a === at ? c.b : c.b === at ? c.a : null
      if (!next || seen.has(next)) continue
      seen.add(next)
      queue.push([next, [...hops, { cable: id, from: at, to: next }]])
    }
  }
  const hops = []
  for (const h of route) {
    if (s[h.cable] === false) return { hops, blocked: h.cable }
    hops.push(h)
    if (s[h.to + 'On'] === false) return { hops, blocked: h.to }
  }
  return { hops, blocked: null }
}
const back = hops => hops.map(h => ({ cable: h.cable, from: h.to, to: h.from })).reverse()
const there = (hops, kind = 'ask') => ({ hops, kind })
const reply = hops => ({ hops: back(hops), kind: 'reply' })

export const duration = sec => {
  if (sec < 1) return 'under 1 second'
  if (sec < 90) return `${Math.round(sec)} seconds`
  if (sec < 5400) return `${Math.round(sec / 60)} minutes`
  if (sec < 172800) return `${(sec / 3600).toFixed(1)} hours`
  return `${(sec / 86400).toFixed(1)} days`
}
// About 94% of the link rate is left for file data after network headers.
export const copyRate = (gbit, diskMBs = Infinity) => Math.min(gbit * 1000 / 8 * 0.94, diskMBs)

export const lessons = [
  {
    id: 'online', title: 'Get a laptop online',
    overview: 'A page can load only when there is a complete path from the laptop to the website and back. The router sits in the middle. It gives the laptop an address, then passes its requests to the internet.',
    intro: 'Two cables are not plugged in yet. Connect them, then open a website.',
    parts: {
      internet: part('internet', [-6.6, -2], [40, 60]), modem: part('modem', [-2.9, -2], [130, 60]),
      router: part('router', [1.2, -2], [225, 60]), laptop: part('laptop', [-2, 4.4], [310, 150]),
    },
    cables: {
      street: { a: 'internet', b: 'modem', pa: 0, pb: 0, color: 'fibre' },
      wan: { a: 'modem', b: 'router', pa: 1, pb: 0, color: 'yellow' },
      lan: { a: 'router', b: 'laptop', pa: 2, pb: 1, color: 'blue' },
    },
    state: { wan: false, lan: false, routerOn: true },
    controls: [
      ['Cables', { toggle: 'wan', label: 'Fibre box to router' }, { toggle: 'lan', label: 'Router to laptop' }],
      ['Router power', { choice: 'routerOn', options: [[false, 'Off'], [true, 'On']] }],
    ],
    action: () => 'Open a website',
    status: s => ['Laptop address', s.lan && s.routerOn ? '192.168.1.50, from the router' : 'None from a router'],
    goals: ['Load a website', 'Unplug the fibre box from the router, but keep the laptop\'s address', 'Turn the router off and try again'],
    run(s) {
      const { hops, blocked } = walk(this, s, 'laptop', 'internet')
      if (!blocked) return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: 'Page loaded',
        msg: 'The page loaded. The request went out through the router, and the answer came back the same way.' }
      const msg = {
        lan: 'The laptop has no cable, so the request never leaves it. Plug it into the router.',
        router: 'The router is off. The laptop gets no address, and nothing can pass through.',
        wan: 'The request got to the router and stopped. The laptop still has its address, because the router gives that out, not the internet.',
      }[blocked]
      return { ok: false, legs: [there(hops)], goals: { wan: [1], router: [2] }[blocked] || [], screen: 'No internet', msg }
    },
    math: {
      title: 'How long is a download?',
      text: 'Providers sell speed in megabits. Files are measured in megabytes. One byte is 8 bits, so divide the line speed by 8.',
      inputs: [['size', 'File size', 1, 200, 1, 50, 'GB'], ['speed', 'Line speed', 25, 2500, 25, 500, 'Mb/s']],
      calc: v => [['Best speed', `${(v.speed / 8).toFixed(1)} MB/s`], ['Download time', duration(v.size * 8000 / v.speed)]],
      formula: 'time = file size × 8 ÷ line speed', note: 'Real downloads are a little slower.',
    },
  },
  {
    id: 'switch', title: 'Add a switch',
    overview: 'A router has few ports. A switch adds more. When two devices share a switch, their traffic goes directly between them. It does not go through the router, and it does not use your internet line.',
    intro: 'Copy a 10 GB file to the NAS. Then unplug the router and see what still works.',
    parts: {
      internet: part('internet', [-8, -2], [36, 60]), router: part('router', [-4.2, -2], [118, 60]),
      switch: part('switch', [0.4, -2], [210, 60]), nas: part('nas', [4.8, -2], [318, 60]),
      laptop: part('laptop', [-2.4, 4.4], [210, 155]),
    },
    cables: {
      street: { a: 'internet', b: 'router', pa: 0, pb: 0, color: 'fibre' },
      uplink: { a: 'router', b: 'switch', pa: 2, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 2, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 4, pb: 0, color: 'red' },
    },
    state: { uplink: true, lap: true, nasCable: true, target: 'nas', lapSpeed: 1, nasSpeed: 1 },
    controls: [
      ['Send to', { choice: 'target', options: [['nas', 'NAS'], ['internet', 'Website']] }],
      ['Cables', { toggle: 'uplink', label: 'Router to switch' }, { toggle: 'lap', label: 'Switch to laptop' }, { toggle: 'nasCable', label: 'Switch to NAS' }],
      ['Laptop network port', { choice: 'lapSpeed', options: [[1, '1 Gb/s'], [2.5, '2.5 Gb/s']] }],
      ['NAS network port', { choice: 'nasSpeed', options: [[1, '1 Gb/s'], [2.5, '2.5 Gb/s']] }],
    ],
    action: s => s.target === 'nas' ? 'Copy a 10 GB file' : 'Open a website',
    status: s => ['Laptop to NAS', `${Math.min(s.lapSpeed, s.nasSpeed)} Gb/s, set by the slower port`],
    goals: ['Copy a file to the NAS', 'Copy it with the router unplugged', 'Make the copy faster than 1 Gb/s'],
    run(s) {
      const { hops, blocked } = walk(this, s, 'laptop', s.target)
      if (blocked) return { ok: false, legs: [there(hops)], goals: [], screen: 'Can\'t connect', msg: {
        lap: 'The laptop is not plugged in, so nothing leaves it.',
        nasCable: 'The switch has no cable to the NAS, so the file has nowhere to go.',
        uplink: 'The switch has no path to the router, so there is no internet. Send to the NAS instead: that still works.',
      }[blocked] }
      if (s.target === 'internet') return { ok: true, legs: [there(hops), reply(hops)], goals: [], screen: 'Page loaded',
        msg: 'The page loaded. Internet traffic goes from the switch to the router, then out.' }
      const gbit = Math.min(s.lapSpeed, s.nasSpeed)
      const mixed = s.lapSpeed !== s.nasSpeed ? ' One port is still 1 Gb/s, and the slowest link sets the speed.' : ''
      return { ok: true, legs: [there(hops), reply(hops)], screen: 'File copied',
        goals: [0, ...(s.uplink ? [] : [1]), ...(gbit > 1 ? [2] : [])],
        msg: `The copy takes about ${duration(10000 / copyRate(gbit))}. It never touched the router.${mixed}` }
    },
    math: {
      title: 'What slows a copy down?',
      text: 'A copy runs at the speed of its slowest part: the network link or the disk. A faster network does not help if the disk is the limit.',
      inputs: [['size', 'Data to copy', 10, 4000, 10, 500, 'GB'], ['link', 'Network link', 1, 10, 0.5, 1, 'Gb/s'], ['disk', 'Disk speed', 80, 1000, 10, 200, 'MB/s']],
      calc: v => [['Slowest part', copyRate(v.link) < v.disk ? 'Network' : 'Disk'], ['Real speed', `${Math.round(copyRate(v.link, v.disk))} MB/s`], ['Copy time', duration(v.size * 1000 / copyRate(v.link, v.disk))]],
      formula: 'time = data ÷ the slower of network and disk', note: 'Common link speeds are 1, 2.5, 5 and 10 Gb/s. Network speed here is 94% of the link rate, to allow for headers.',
    },
  },
  {
    id: 'server', title: 'Run a server',
    overview: 'One server can run many apps. The address finds the machine. The port number finds the app on that machine. When something fails, the type of failure tells you where to look.',
    intro: 'The server is on, but no app is running. Start one, then open it from the laptop.',
    parts: {
      switch: part('switch', [-1.8, -2], [100, 60]), server: part('server', [3, -2], [275, 60]), laptop: part('laptop', [-3.8, 4.4], [100, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      srv: { a: 'switch', b: 'server', pa: 4, pb: 0, color: 'red' },
    },
    state: { serverOn: true, media: false, photos: false, port: 'media' },
    controls: [
      ['Server power', { choice: 'serverOn', options: [[false, 'Off'], [true, 'On']] }],
      ['Apps on the server', { toggle: 'media', label: 'Media app, port 8096', on: 'Running', off: 'Stopped' }, { toggle: 'photos', label: 'Photo app, port 2283', on: 'Running', off: 'Stopped' }],
      ['Open from the laptop', { choice: 'port', options: [['media', ':8096'], ['photos', ':2283']] }],
    ],
    action: s => `Open 192.168.1.20:${s.port === 'media' ? 8096 : 2283}`,
    status: s => ['Server', !s.serverOn ? 'Off' : `On, ${s.media + s.photos} of 2 apps running`],
    goals: ['Open a running app', 'Get "connection refused"', 'Get no answer at all'],
    run(s) {
      const { hops, blocked } = walk(this, s, 'laptop', 'server')
      const name = s.port === 'media' ? 'media' : 'photo'
      if (blocked) return { ok: false, legs: [there(hops)], goals: [2], screen: 'Timed out',
        msg: 'No answer. The laptop waits, then gives up. Silence usually means that the machine is off, the address is wrong, or a firewall drops the traffic.' }
      if (!s[s.port]) return { ok: false, legs: [there(hops), { hops: back(hops), kind: 'refuse' }], goals: [1], screen: 'Refused',
        msg: `Connection refused. The server is alive and answered "no", because the ${name} app is not listening on that port. Start the app.` }
      return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: 'App open',
        msg: `The ${name} app opened. The address found the server, and the port found the app.` }
    },
    math: {
      title: 'What does it cost to leave on?',
      text: 'A server runs all day, so its idle power matters more than its peak power. Measure yours with a plug-in power meter.',
      inputs: [['watts', 'Average power', 5, 300, 5, 15, 'W'], ['price', 'Electricity price', 0.05, 0.6, 0.01, 0.15, 'per kWh']],
      calc: v => [['Energy in a year', `${Math.round(v.watts * 8.76)} kWh`], ['Cost in a year', (v.watts * 8.76 * v.price).toFixed(2)]],
      formula: 'yearly cost = watts × 8,760 hours ÷ 1,000 × price', note: 'The cost is in the same currency as your price.',
    },
  },
  {
    id: 'dns', title: 'Find it by name',
    overview: 'People remember names. Networks use addresses. DNS connects the two: the laptop asks the DNS box for the address of a name, then contacts that address. That is two trips, and either can fail.',
    intro: 'The DNS box has no record for media.home.arpa yet. Try the name, then add the record.',
    parts: {
      dns: part('dns', [-4.8, -2], [55, 60]), switch: part('switch', [-0.8, -2], [180, 60]),
      server: part('server', [3.8, -2], [305, 60]), laptop: part('laptop', [-3.2, 4.4], [180, 155]),
    },
    cables: {
      dnsCable: { a: 'dns', b: 'switch', pa: 0, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 2, pb: 1, color: 'blue' },
      srv: { a: 'switch', b: 'server', pa: 4, pb: 0, color: 'red' },
    },
    state: { dnsOn: true, record: '', ip: '20', by: 'name', media: true, photos: false },
    controls: [
      ['Open by', { choice: 'by', options: [['name', 'Name'], ['address', '192.168.1.20']] }],
      ['DNS record for media.home.arpa', { choice: 'record', options: [['', 'None'], ['20', '.1.20'], ['37', '.1.37']] }],
      ['DNS box power', { choice: 'dnsOn', options: [[false, 'Off'], [true, 'On']] }],
      ['Server\'s real address', { choice: 'ip', options: [['20', '.1.20'], ['37', '.1.37']] }],
    ],
    action: s => s.by === 'name' ? 'Open media.home.arpa' : 'Open 192.168.1.20',
    status: s => ['Name points to', s.record ? `192.168.1.${s.record}${s.record === s.ip ? '' : `, but the server is at .1.${s.ip}`}` : 'Nothing yet'],
    goals: ['Open the server by name', 'Turn DNS off, then get in by address', 'Move the server to .1.37 and repair the name'],
    run(s) {
      const legs = []
      let target = '20'
      if (s.by === 'name') {
        const q = walk(this, s, 'laptop', 'dns')
        legs.push(there(q.hops, 'dns'))
        if (q.blocked) return { ok: false, legs, goals: [], screen: 'DNS failed',
          msg: 'The DNS box did not answer, so the laptop has no address to use. The server is fine. Try its address instead.' }
        legs.push({ hops: back(q.hops), kind: s.record ? 'dns' : 'refuse' })
        if (!s.record) return { ok: false, legs, goals: [], screen: 'Name not found',
          msg: 'The DNS box answered: no such name. Add a record that points to the server.' }
        target = s.record
      }
      const { hops } = walk(this, s, 'laptop', 'server')
      if (target !== s.ip) return { ok: false, legs: [...legs, there(hops.slice(0, 1))], goals: [], screen: 'Timed out',
        msg: `Nothing lives at 192.168.1.${target} now. The server is at .1.${s.ip}. ${s.by === 'name' ? 'Update the record' : 'Use the name instead'}, and give the server a fixed address in the router.` }
      return { ok: true, legs: [...legs, there(hops), reply(hops)], screen: 'App open',
        goals: s.by === 'name' ? [0, ...(s.ip === '37' ? [2] : [])] : s.dnsOn ? [] : [1],
        msg: s.by === 'name' ? `Two trips. First DNS answered 192.168.1.${target}, then the laptop opened the server there.` : 'One trip. An address needs no DNS, so this works even when the DNS box is off.' }
    },
    math: {
      title: 'How long do old answers stay?',
      text: 'Devices keep a DNS answer for a set time, called the TTL. A long TTL means fewer lookups. A short TTL means changes arrive sooner. The 3D model has no such memory: it asks every time.',
      inputs: [['ttl', 'TTL', 1, 1440, 1, 60, 'min']],
      calc: v => [['Longest wait after a change', duration(v.ttl * 60)], ['Most lookups per device in a day', String(Math.ceil(1440 / v.ttl))]],
      formula: 'lookups in a day = 1,440 minutes ÷ TTL', note: 'This is for one name on one device. Before you move a server, lower the TTL.',
    },
  },
]
