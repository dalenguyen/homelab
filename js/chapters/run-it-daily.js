import { part, walk, back, there, reply, duration } from '../network.js'

// Lesson 'power': watts per device group, and the energy that the battery can really give.
const WATTS = { upsServer: 40, upsSwitch: 10, upsNet: 20 }, BATTERY = 35
const load = s => Object.keys(WATTS).reduce((sum, k) => sum + (s[k] ? WATTS[k] : 0), 0)
const minutes = s => BATTERY / load(s) * 60

export default { title: 'Run it every day', lessons: [
  {
    id: 'containers', title: 'Containers and volumes',
    overview: 'An image is a read-only package with an app and the files it needs. A container is one running copy of an image. To update the app, you delete the container and make a new one from a newer image. Files that were saved only inside the old container are deleted with it. A volume is storage outside the container, so it stays.',
    intro: 'The photo app keeps its photos inside the container. Restart it first: the photos are still there. Then update it.',
    parts: {
      switch: part('switch', [-1.8, -2], [100, 60]), host: part('containers', [3, -2], [275, 60]), laptop: part('laptop', [-3.8, 4.4], [100, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      srv: { a: 'switch', b: 'host', pa: 4, pb: 0, color: 'red' },
    },
    state: { data: 'inside', backup: false, task: 'restart' },
    controls: [
      ['The app saves photos', { choice: 'data', options: [['inside', 'In the container'], ['volume', 'In a volume']] }],
      ['Before you start', { toggle: 'backup', label: 'Back up the volume', on: 'Yes', off: 'No' }],
      ['What to do', { choice: 'task', options: [['restart', 'Restart'], ['update', 'Update'], ['rollback', 'Update, then undo']] }],
    ],
    action: s => ({ restart: 'Restart, then open the app', update: 'Update to version 2, then open', rollback: 'Update, go back to version 1, open' })[s.task],
    status: s => ['Photos are', s.data === 'volume' ? 'in a volume, outside the container' : 'inside the container only'],
    goals: ['Lose the photos in an update', 'Update and keep the photos', 'Undo an update and still have the photos'],
    hints: [{ task: 'update' }, { task: 'update', data: 'volume' }, { task: 'rollback', data: 'volume', backup: true }],
    run(s) {
      const { hops } = walk(this, s, 'laptop', 'host')
      const legs = [there(hops), reply(hops)]
      if (s.task === 'restart') return { ok: true, legs, goals: [], screen: 'Photos are there',
        msg: 'The photos are still there. A restart uses the same container, so its files stay. An update is different: it makes a new container.' }
      if (s.data === 'inside') return { ok: false, legs, goals: [0], screen: '0 photos',
        msg: `The app opens, but it is empty. The photos were deleted with the old container. ${s.backup ? 'The backup does not help: it copied the volume, and the photos were never in it.' : 'Save the photos in a volume, then update again.'}` }
      if (s.task === 'update') return { ok: true, legs, goals: [1], screen: 'Photos are there',
        msg: `Version 2 runs in a new container. It uses the same volume, so the photos are there. ${s.backup ? 'You also have a backup if you must go back.' : 'But you have no backup. Try to undo the update.'}` }
      if (!s.backup) return { ok: false, legs: [there(hops), { hops: back(hops), kind: 'refuse' }], goals: [], screen: 'Refused',
        msg: 'Connection refused. Version 2 changed the format of the data in the volume. Version 1 cannot read the new format, so it stops. Back up the volume before you update.' }
      return { ok: true, legs, goals: [2], screen: 'Photos are there',
        msg: 'Version 1 works again. You restored the backup, so the volume has the old data format. Photos added after the backup would be lost.' }
    },
    math: {
      title: 'What does a backup cost?',
      text: 'Stop the app before you copy its volume, or use the backup tool of the app. If files change during the copy, the backup can be unusable. The copy time is then the time that your app is off.',
      inputs: [['size', 'Volume size', 1, 500, 1, 40, 'GB'], ['disk', 'Copy speed', 20, 500, 10, 100, 'MB/s'], ['keep', 'Backups to keep', 1, 30, 1, 7, 'copies']],
      calc: v => [['Copy time', duration(v.size * 1000 / v.disk)], ['Space for full copies', `${(v.size * v.keep).toLocaleString('en')} GB`]],
      formula: 'time = volume size ÷ copy speed', note: 'Many backup tools save only what changed, and need much less space. In the 3D model, version 2 always changes the data format. Real updates do this only sometimes, so read the release notes. A folder of the host that you share with the container (a bind mount) also stays after an update.',
    },
  },
  {
    id: 'vms', title: 'Virtual machines and containers',
    overview: 'The kernel is the core of an operating system. It controls the memory, the disks and the network. Containers all use the kernel of the host, which is the real machine. A virtual machine (VM) is a complete computer made in software, with its own kernel. This decides how far a crash can spread.',
    intro: 'Two apps run on one host. Crash something, then see if the photo app still opens.',
    parts: {
      switch: part('switch', [-1.8, -2], [100, 60]), host: part('vmhost', [3, -2], [275, 60]), laptop: part('laptop', [-3.8, 4.4], [100, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      srv: { a: 'switch', b: 'host', pa: 4, pb: 0, color: 'red' },
    },
    state: { layout: 'vms', crash: 'none', open: 'photos' },
    controls: [
      ['Each app runs in', { choice: 'layout', options: [['vms', 'Its own VM'], ['containers', 'A container']] }],
      ['Crash', { choice: 'crash', options: [['none', 'Nothing'], ['app', 'Media app'], ['kernel', 'Kernel under it'], ['host', 'Host']] }],
      ['Open from the laptop', { choice: 'open', options: [['photos', 'Photos'], ['media', 'Media']] }],
    ],
    action: s => `Open the ${s.open === 'media' ? 'media' : 'photo'} app`,
    status: s => ['Kernels', s.layout === 'vms' ? '3: one for the host, one for each VM' : '1: the host kernel, shared by both containers'],
    goals: ['Crash the kernel under the media app in a VM, and still open photos', 'Crash that kernel with containers, and lose photos too', 'Crash the host under the two VMs, and get no answer'],
    hints: [{ crash: 'kernel' }, { crash: 'kernel', layout: 'containers' }, { crash: 'host' }],
    run(s) {
      const { hops } = walk(this, s, 'laptop', 'host')
      const vms = s.layout === 'vms', name = s.open === 'media' ? 'media' : 'photo'
      const silent = (goals, msg) => ({ ok: false, legs: [there(hops)], goals, screen: 'Timed out', msg })
      if (s.crash === 'host') return silent(vms ? [2] : [], `No answer. The host crashed, so everything on it stopped. ${vms ? 'Two VMs on one host still share its hardware and power.' : 'Containers cannot run without their host.'} To survive this, you need a second machine.`)
      if (s.crash === 'kernel' && !vms) return silent(s.open === 'photos' ? [1] : [], 'No answer. The containers share the kernel of the host. When that kernel crashed, the whole host stopped, with both apps.')
      if (s.crash === 'kernel' && s.open === 'media') return silent([], 'No answer. The kernel in the media VM crashed, so that VM is stopped. The other VM has its own kernel. Open photos to see it.')
      if (s.crash === 'app' && s.open === 'media') return { ok: false, legs: [there(hops), { hops: back(hops), kind: 'refuse' }], goals: [], screen: 'Refused',
        msg: 'Connection refused. Only the media app stopped. The kernel under it still runs, so it can answer "no". Open photos: that app is not affected.' }
      return { ok: true, legs: [there(hops), reply(hops)], goals: s.crash === 'kernel' ? [0] : [], screen: 'App open', msg: {
        none: `The ${name} app opened. Nothing has crashed yet. Crash something and try again.`,
        app: 'The photo app opened. A crash of one app does not stop the other, in a container or in a VM. Now crash the kernel.',
        kernel: 'The photo app opened. The kernel crash stopped the media VM only, because the photo VM has its own kernel.',
      }[s.crash] }
    },
    math: {
      title: 'How many apps fit?',
      text: 'A VM starts a complete operating system, and that needs memory. A container needs only the memory of the app. Here each app gets its own container or its own VM.',
      inputs: [['ram', 'Host memory', 8, 128, 8, 16, 'GB'], ['app', 'Memory for each app', 0.5, 8, 0.5, 1, 'GB'], ['os', 'Extra for each VM', 0.5, 4, 0.5, 1, 'GB']],
      calc: v => [['As containers', `${Math.floor((v.ram - 2) / v.app)} apps`], ['As VMs', `${Math.floor((v.ram - 2) / (v.app + v.os))} apps`]],
      formula: 'apps = (host memory - 2 GB) ÷ memory for each', note: 'The 2 GB is kept for the host. This counts memory only, not processor or disk. Many people use both: a few VMs, with containers inside them. The 3D model does not show automatic restarts, or faults in the VM software itself.',
    },
  },
  {
    id: 'power', title: 'The power goes out',
    overview: 'A UPS (uninterruptible power supply) is a battery between the wall socket and your devices. It gives you some minutes, not a full day. Each device on the path needs power, not only the server. Before the battery is empty, the server must shut down cleanly: it finishes its writes, then turns off.',
    intro: 'The power is out and nothing is on the UPS. The laptop has its own battery. Choose what the UPS feeds. Its lights show your choice.',
    parts: {
      internet: part('internet', [-8.6, -2], [28, 60]), modem: part('modem', [-5.6, -2], [98, 60]),
      router: part('router', [-1.9, -2], [168, 60]), switch: part('switch', [1.8, -2], [240, 60]), server: part('server', [5.8, -2], [320, 60]),
      ups: part('ups', [5.6, 5.2], [320, 155]), laptop: part('laptop', [-1.8, 7], [240, 155]),
    },
    cables: {
      street: { a: 'internet', b: 'modem', pa: 0, pb: 0, color: 'fibre' },
      wan: { a: 'modem', b: 'router', pa: 1, pb: 0, color: 'yellow' },
      uplink: { a: 'router', b: 'switch', pa: 3, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 2, pb: 1, color: 'blue' },
      srv: { a: 'switch', b: 'server', pa: 5, pb: 0, color: 'red' },
    },
    state: { upsServer: false, upsSwitch: false, upsNet: false, shutdown: false, after: 10, target: 'server', media: true, photos: true },
    controls: [
      ['Power from the UPS', { toggle: 'upsServer', label: 'Server, 40 W', on: 'On UPS', off: 'Wall only' }, { toggle: 'upsSwitch', label: 'Switch, 10 W', on: 'On UPS', off: 'Wall only' }, { toggle: 'upsNet', label: 'Router and fibre box, 20 W', on: 'On UPS', off: 'Wall only' }],
      ['When 5 minutes of battery are left', { toggle: 'shutdown', label: 'Shut the server down', on: 'Yes', off: 'No' }],
      ['Time since the power went out', { choice: 'after', options: [[10, '10 min'], [40, '40 min'], [60, '60 min']] }],
      ['Open from the laptop', { choice: 'target', options: [['server', 'Server'], ['internet', 'Website']] }],
    ],
    action: s => `Open ${s.target === 'server' ? 'the server' : 'a website'} after ${s.after} minutes`,
    status: s => ['Battery', load(s) ? `${BATTERY} Wh ÷ ${load(s)} W = about ${Math.round(minutes(s))} minutes` : 'Nothing is plugged into it'],
    goals: ['Open the server while the power is out', 'Keep the server on, but lose the path to it', 'Shut the server down cleanly before the battery is empty'],
    hints: [{ upsServer: true, upsSwitch: true }, { upsServer: true }, { upsServer: true, upsSwitch: true, shutdown: true, after: 60 }],
    run(s) {
      const early = s.upsServer && s.shutdown, stop = minutes(s) - 5
      // After a clean shutdown the server uses no power, so the last 5 minutes of energy last longer for the rest.
      const empty = early ? stop + 5 * load(s) / (load(s) - WATTS.upsServer) : minutes(s)
      const serverOn = s.upsServer && s.after < (early ? stop : empty), clean = early && !serverOn
      const switchOn = s.upsSwitch && s.after < empty, netOn = s.upsNet && s.after < empty
      const { hops, blocked } = walk(this, { ...s, serverOn, switchOn, routerOn: netOn, modemOn: netOn }, 'laptop', s.target)
      const server = serverOn ? 'The server still runs.' : clean ? 'The server shut down cleanly, so its data is safe.'
        : `The server lost power ${s.upsServer ? 'when the battery was empty' : 'at once'}, without a clean shutdown. Data that it was writing can be lost or damaged.`
      const goals = [...(!blocked && s.target === 'server' ? [0] : []), ...(serverOn && !switchOn ? [1] : []), ...(clean ? [2] : [])]
      if (!blocked) return { ok: true, legs: [there(hops), reply(hops)], goals, screen: s.target === 'server' ? 'App open' : 'Page loaded',
        msg: s.target === 'server' ? 'The server answered. The switch and the server both have power from the UPS.' : `The page loaded. The switch, router and fibre box all have power. This also needs your provider to have power. ${server}` }
      const why = on => on ? 'The battery is empty. Less load makes it last longer.' : 'Plug it into the UPS.'
      return { ok: false, legs: [there(hops)], goals, screen: 'No answer', msg: {
        switch: `The switch has no power, so the laptop cannot reach anything. ${why(s.upsSwitch)} ${server}`,
        router: `The router has no power, so there is no internet. ${why(s.upsNet)} ${server}`,
        server: `The path works, but the server is off. ${server} ${clean ? 'Start it again when the power is back.' : 'Plug it into the UPS.'}`,
      }[blocked] }
    },
    math: {
      title: 'How long does the battery last?',
      text: 'Runtime depends on the energy in the battery, in watt-hours (Wh), and on the load, in watts. The large VA number on the box does not tell you the runtime. It is a limit for how much load the UPS can carry at one time.',
      inputs: [['wh', 'Battery energy', 40, 1500, 10, 80, 'Wh'], ['use', 'Part you can use', 30, 90, 5, 50, '%'], ['watts', 'Load', 10, 400, 5, 70, 'W']],
      calc: v => [['Usable energy', `${Math.round(v.wh * v.use / 100)} Wh`], ['Runtime', duration(v.wh * v.use / 100 / v.watts * 3600)]],
      formula: 'hours = battery Wh × usable part ÷ watts', note: 'The usable part gets smaller with a high load and with age. Look at the runtime table of the maker, and test your UPS. The automatic shutdown needs a data cable, often USB, from the UPS to the server, and software that listens to it. The 3D model does not show this cable or the power cables.',
    },
  },
  {
    id: 'monitor', title: 'Know before your users do',
    overview: 'A monitor asks each app "are you there?" again and again, and sends you an alert when one does not answer. But a monitor can fail too. No alert can mean that all is well, or that the monitor is dead. So the place of the monitor matters. It can also send a heartbeat: a short "I am alive" message, again and again, to a service outside your home. When the messages stop, that service alerts you.',
    intro: 'You are away from home with the laptop. The media app has stopped, and the monitor runs on the same server. Check for an alert. Then turn the server off.',
    parts: {
      server: part('server', [-5.6, -2], [38, 60]), monitor: part('monitor', [-6, 4.6], [38, 155]), switch: part('switch', [-1, -2], [140, 60]),
      router: part('router', [2.8, -2], [225, 60]), internet: part('internet', [6.4, -2], [320, 60]), laptop: part('laptop', [2, 7], [320, 155]),
    },
    cables: {
      srv: { a: 'server', b: 'switch', pa: 0, pb: 0, color: 'red' },
      mon: { a: 'monitor', b: 'switch', pa: 0, pb: 1, color: 'yellow' },
      uplink: { a: 'switch', b: 'router', pa: 5, pb: 0, color: 'yellow' },
      street: { a: 'router', b: 'internet', pa: 3, pb: 0, color: 'fibre' },
      away: { a: 'internet', b: 'laptop', pa: 0, pb: 1, color: 'fibre' },
    },
    state: { media: false, photos: true, serverOn: true, street: true, monitorOn: false, heartbeat: false },
    controls: [
      ['Monitor runs on', { choice: 'monitorOn', options: [[false, 'The server'], [true, 'Its own box']] }],
      ['Outside help', { toggle: 'heartbeat', label: 'Heartbeat to an outside service', on: 'On', off: 'Off' }],
      ['Break something', { toggle: 'media', label: 'Media app', on: 'Running', off: 'Stopped' }, { toggle: 'photos', label: 'Photo app', on: 'Running', off: 'Stopped' }, { toggle: 'serverOn', label: 'Server power', on: 'On', off: 'Off' }, { toggle: 'street', label: 'Home internet line' }],
    ],
    action: () => 'Check for an alert',
    status: s => ['Monitor', s.monitorOn ? 'Running on its own box' : s.serverOn ? 'Running on the server' : 'Dead, together with the server'],
    goals: ['Turn the server off, and get no alert', 'Move the monitor, and get its alert for the dead server', 'Get an alert when the home internet line is down'],
    hints: [{ serverOn: false }, { serverOn: false, monitorOn: true }, { street: false, heartbeat: true }],
    run(s) {
      const from = s.monitorOn ? 'monitor' : 'server', alive = s.monitorOn || s.serverOn
      const down = s.serverOn ? [['media', 'media app'], ['photos', 'photo app']].filter(([k]) => !s[k]).map(([, n]) => n) : ['server']
      const legs = []
      if (s.monitorOn) {
        const { hops, blocked } = walk(this, s, 'monitor', 'server')
        legs.push(there(hops))
        if (!blocked) legs.push(down.length ? { hops: back(hops), kind: 'refuse' } : reply(hops))
      }
      // An alert or a heartbeat takes the same way out of the home.
      const out = walk(this, s, from, 'internet').hops, last = walk(this, s, 'internet', 'laptop').hops
      if (alive && s.street) {
        if (down.length) return { ok: true, legs: [...legs, there([...out, ...last])], goals: s.monitorOn && !s.serverOn ? [1] : [], screen: `Alert: ${s.serverOn ? 'app' : 'server'} down`,
          msg: `You got an alert: the ${down.join(' and the ')} did not answer. ${s.monitorOn ? 'The monitor has its own box, so a dead server does not stop it.' : 'The monitor still works, because only an app stopped. Now turn the server off.'}` }
        return { ok: true, legs: s.heartbeat ? [...legs, there(out)] : legs, goals: [], screen: 'No alert',
          msg: `No alert, because both apps answer. ${s.heartbeat ? 'The heartbeat tells the outside service that the monitor is alive.' : 'But a dead monitor also looks like this. Break something to test it.'}` }
      }
      if (alive) legs.push(there(out))
      const why = alive ? 'The home internet line is down, so nothing from the monitor can get out.' : 'The monitor ran on the server, so it stopped with the server.'
      if (s.heartbeat) return { ok: true, legs: [...legs, there(last)], goals: s.street ? [] : [2], screen: 'Alert: home is silent',
        msg: `You got an alert from the outside service, because the heartbeat stopped. ${why} The outside service knows only that home is silent, not the cause.` }
      return { ok: false, legs, goals: alive ? [] : [0], screen: 'No alert',
        msg: `Something is wrong, but you got no alert. ${why} ${!s.street ? 'Turn on the heartbeat: an outside service can notice the silence.' : 'Move the monitor to its own box, or turn on the heartbeat.'}` }
    },
    math: {
      title: 'How fast do you know?',
      text: 'One failed check can be a short network problem. So most monitors wait for some failed checks in a row before they send an alert. More checks in a row mean fewer false alerts, but a later alert.',
      inputs: [['every', 'Time between checks', 10, 600, 10, 60, 's'], ['fails', 'Failed checks before an alert', 1, 10, 1, 3, 'in a row']],
      calc: v => [['Longest wait for an alert', duration(v.every * v.fails)], ['Checks in a day', Math.round(86400 / v.every).toLocaleString('en')]],
      formula: 'longest wait = time between checks × failed checks', note: 'Add the time that the last check waits for an answer. The outside service also waits before it reports a missing heartbeat. The 3D model does not show these waits. It also checks only that an app answers, not that the app works correctly.',
    },
  },
] }
