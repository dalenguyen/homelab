import { part, walk, there, reply, back, duration, copyRate } from '../network.js'

const vlanRouter = (at, d) => ({ ...part('router', at, d), info: 'Joins networks together. This one supports VLANs: it has one address in each VLAN and passes traffic between them. Its firewall can check that traffic.' })
const vlanSwitch = (at, d) => ({ ...part('switch', at, d), info: 'A managed switch: you can set a VLAN for each port. A simple unmanaged switch has no such settings. Some switches can also pass traffic between VLANs, as a router does. This one cannot.' })

export default { title: 'Split the network', lessons: [
  {
    id: 'flat', title: 'One flat network',
    overview: 'In a flat network, all devices share one network. The switch sends their traffic directly from one to the other. The router never sees it, so the router cannot stop it. This matters when one device is not safe.',
    intro: 'Somebody has taken control of the cheap camera. Can it reach your files on the NAS? Turn on the router rule and try to stop it.',
    parts: {
      router: part('router', [-7.2, -2], [60, 60]), switch: part('switch', [-2, -2], [165, 60]),
      nas: part('nas', [2.2, -2], [300, 60]), camera: part('camera', [5.8, 0.4], [300, 155]), laptop: part('laptop', [-2.7, 4.4], [165, 155]),
    },
    cables: {
      uplink: { a: 'router', b: 'switch', pa: 2, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 3, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 5, pb: 0, color: 'red' },
      camCable: { a: 'switch', b: 'camera', pa: 4, pb: 0, color: 'green' },
    },
    state: { from: 'camera', rule: false, uplink: true, nasRule: false },
    controls: [
      ['Connect to the NAS from', { choice: 'from', options: [['camera', 'Camera'], ['laptop', 'Laptop']] }],
      ['Firewalls', { toggle: 'rule', label: 'Router: block camera to NAS', on: 'On', off: 'Off' }, { toggle: 'nasRule', label: 'NAS: accept only the laptop', on: 'On', off: 'Off' }],
      ['Cables', { toggle: 'uplink', label: 'Router to switch' }],
    ],
    action: s => `Connect from the ${s.from}`,
    status: () => ['One network', 'Every device has a 192.168.1.x address'],
    goals: ['Reach the NAS from the camera with the router rule on', 'Reach it from the camera with the router unplugged', 'Stop the camera at the NAS'],
    hints: [{ rule: true }, { uplink: false }, { nasRule: true }],
    run(s) {
      const { hops } = walk(this, s, s.from, 'nas'), cam = s.from === 'camera'
      if (cam && s.nasRule) return { ok: false, legs: [there(hops)], goals: [2], screen: 'Camera blocked',
        msg: 'The request got to the NAS, and the firewall on the NAS dropped it. This works, but you must do it on every device, and many devices have no firewall. The next lesson shows a better way.' }
      const why = !cam ? 'The laptop is allowed, and its traffic went through the switch only.'
        : !s.uplink ? 'The router is not even connected. The switch sends the traffic directly, and the devices still have the addresses that the router gave them earlier.'
        : s.rule ? 'The router rule did nothing, because this traffic never went to the router. The switch sent it directly.'
        : 'Nothing stood in the way. Turn on the router rule and try again.'
      return { ok: true, legs: [there(hops), reply(hops)], screen: cam ? 'Camera got through' : 'Connected',
        goals: cam ? [...(s.rule && s.uplink ? [0] : []), ...(s.uplink ? [] : [1])] : [],
        msg: `The ${s.from} reached the NAS. ${why}${cam ? ' The NAS can still ask for a password, but that is now the only lock.' : ''}` }
    },
    math: {
      title: 'How far can one bad device reach?',
      text: 'In a flat network, one bad device can contact all the others directly. Split the devices into networks, and it can directly contact only the devices in its own network.',
      inputs: [['devices', 'Devices at home', 10, 100, 1, 30, ''], ['nets', 'Networks of equal size', 1, 6, 1, 3, '']],
      calc: v => [['Direct reach, flat network', `${v.devices - 1} devices`], ['Direct reach, after the split', `${Math.ceil(v.devices / v.nets) - 1} devices`]],
      formula: 'direct reach = devices ÷ networks - 1', note: 'The router is not counted. If the devices do not divide equally, this shows the largest network. Some switches can also filter traffic inside one network. The switch in this lesson cannot.',
    },
  },
  {
    id: 'vlans', title: 'Make two networks with VLANs',
    overview: 'A VLAN is a virtual network. You give each switch port a VLAN number, and the switch then keeps the VLANs apart, as if they were separate switches. To get from one VLAN to another, traffic must go through a router. You need a managed switch and a router that supports VLANs.',
    intro: 'All three devices are in VLAN 10. Move the camera to VLAN 30 and see how the path changes.',
    parts: {
      router: vlanRouter([-7.2, -2], [60, 60]), switch: vlanSwitch([-2, -2], [165, 60]),
      nas: part('nas', [2.2, -2], [300, 60]), camera: part('camera', [5.8, 0.4], [300, 155]), laptop: part('laptop', [-2.7, 4.4], [165, 155]),
    },
    cables: {
      uplink: { a: 'router', b: 'switch', pa: 2, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 3, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 5, pb: 0, color: 'red' },
      camCable: { a: 'switch', b: 'camera', pa: 4, pb: 0, color: 'green' },
    },
    state: { from: 'camera', camera: 10, nas: 10, laptop: 10, uplink: true },
    controls: [
      ['Connect to the NAS from', { choice: 'from', options: [['camera', 'Camera'], ['laptop', 'Laptop']] }],
      ['Camera port', { choice: 'camera', options: [[10, 'VLAN 10'], [30, 'VLAN 30']] }],
      ['NAS port', { choice: 'nas', options: [[10, 'VLAN 10'], [30, 'VLAN 30']] }],
      ['Laptop port', { choice: 'laptop', options: [[10, 'VLAN 10'], [30, 'VLAN 30']] }],
      ['Cables', { toggle: 'uplink', label: 'Router to switch' }],
    ],
    action: s => `Connect from the ${s.from}`,
    status: s => [`${s.from === 'camera' ? 'Camera' : 'Laptop'} and NAS`, s[s.from] === s.nas ? `both in VLAN ${s.nas}` : `in VLAN ${s[s.from]} and VLAN ${s.nas}`],
    goals: ['Connect two devices in different VLANs', 'Unplug the router and lose the path between VLANs', 'With the router unplugged, connect two devices in the same VLAN'],
    hints: [{ camera: 30 }, { camera: 30, uplink: false }, { uplink: false }],
    run(s) {
      if (s[s.from] === s.nas) {
        const { hops } = walk(this, s, s.from, 'nas')
        return { ok: true, legs: [there(hops), reply(hops)], goals: s.uplink ? [] : [2], screen: 'Connected',
          msg: `Both devices are in VLAN ${s.nas}, so the switch sent the traffic directly.${s.uplink ? ' Put them in different VLANs and try again.' : ' It does not need the router.'}` }
      }
      const up = walk(this, s, s.from, 'router')
      if (up.blocked) return { ok: false, legs: [there(up.hops)], goals: [1], screen: 'No path',
        msg: `The NAS is in another network, so the ${s.from} must send its traffic to the router. The router is unplugged, and the switch does not pass traffic between VLANs. Plug the router in, or use the same VLAN.` }
      const hops = [...up.hops, ...walk(this, s, 'router', 'nas').hops]
      return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: 'Connected',
        msg: 'It still connected, but by a different path: switch, router, then the same cable back to the switch. A router passes traffic between its networks unless a firewall rule blocks it. Now there is a place for that rule.' }
    },
    math: {
      title: 'How many devices fit in one VLAN?',
      text: 'Each VLAN normally gets its own range of addresses, called a subnet. An IPv4 address has 32 bits. The prefix, such as /24, says how many of them name the network. The other bits name the device.',
      inputs: [['prefix', 'Prefix length', 20, 29, 1, 24, 'bits']],
      calc: v => [['Addresses for devices', (2 ** (32 - v.prefix) - 3).toLocaleString('en-US')], ['Subnets of this size in 192.168.x.x', (2 ** (v.prefix - 16)).toLocaleString('en-US')]],
      formula: 'addresses for devices = 2^(32 - prefix) - 3', note: 'The 3 are the network address, the broadcast address and the router. In the 3D model, a device gets a new address as soon as you change its VLAN. A real device may need to reconnect first.',
    },
  },
  {
    id: 'trunk', title: 'One cable, many VLANs',
    overview: 'One cable between router and switch can carry many VLANs. Data travels in small units called frames. On this cable, each frame gets a tag with its VLAN number. A link that carries tagged frames for several VLANs is called a trunk. The switch has a list of the VLANs that may use it.',
    intro: 'The laptop and the NAS are in VLAN 10. The camera is in VLAN 30. The laptop can get online, but the camera cannot. Find the reason.',
    parts: {
      internet: part('internet', [-9.2, -2], [32, 60]), router: vlanRouter([-5.7, -2], [110, 60]), switch: vlanSwitch([-0.8, -2], [200, 60]),
      nas: part('nas', [3, -2], [310, 60]), camera: part('camera', [6.8, 0.4], [310, 155]), laptop: part('laptop', [-1.5, 4.4], [200, 155]),
    },
    cables: {
      street: { a: 'internet', b: 'router', pa: 0, pb: 0, color: 'fibre' },
      uplink: { a: 'router', b: 'switch', pa: 2, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 3, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 5, pb: 0, color: 'red' },
      camCable: { a: 'switch', b: 'camera', pa: 4, pb: 0, color: 'green' },
    },
    state: { from: 'laptop', to: 'internet', v10: true, v30: false, uplink: true },
    controls: [
      ['Send from', { choice: 'from', options: [['laptop', 'Laptop, VLAN 10'], ['camera', 'Camera, VLAN 30']] }],
      ['Send to', { choice: 'to', options: [['internet', 'Internet'], ['nas', 'NAS, VLAN 10']] }],
      ['VLANs allowed on the trunk', { toggle: 'v10', label: 'VLAN 10', on: 'Allowed', off: 'Not allowed' }, { toggle: 'v30', label: 'VLAN 30', on: 'Allowed', off: 'Not allowed' }],
      ['Cables', { toggle: 'uplink', label: 'Trunk, router to switch' }],
    ],
    action: s => `Send from the ${s.from}`,
    status: s => ['Trunk carries', !s.uplink ? 'nothing, it is unplugged' : [s.v10 && 'VLAN 10', s.v30 && 'VLAN 30'].filter(Boolean).join(' and ') || 'no VLANs'],
    goals: ['Send from the camera while its VLAN is not on the trunk', 'Get the camera online', 'Reach the NAS from the laptop with VLAN 10 off the trunk'],
    hints: [{ from: 'camera' }, { from: 'camera', v30: true }, { to: 'nas', v10: false }],
    run(s) {
      const own = s.from === 'laptop' ? 10 : 30
      if (own === 10 && s.to === 'nas') {
        const { hops } = walk(this, s, 'laptop', 'nas')
        return { ok: true, legs: [there(hops), reply(hops)], goals: s.v10 ? [] : [2], screen: 'Connected',
          msg: 'The laptop and the NAS are both in VLAN 10 on the same switch. The switch sent the traffic directly, so the trunk does not matter here.' }
      }
      const up = walk(this, s, s.from, 'router')
      if (up.blocked) return { ok: false, legs: [there(up.hops)], goals: [], screen: 'No path',
        msg: 'The trunk is unplugged, so every VLAN has lost its path to the router. Plug it in.' }
      if (!s['v' + own]) return { ok: false, legs: [there(up.hops.slice(0, 1))], goals: own === 30 ? [0] : [], screen: 'No path',
        msg: `The traffic stopped at the switch. VLAN ${own} is not allowed on the trunk, so it has no path to the router. The cable is fine, and other VLANs can still use it. Allow VLAN ${own} on the trunk.` }
      const down = walk(this, s, 'router', s.to).hops
      if (s.to === 'nas' && !s.v10) return { ok: false, legs: [there([...up.hops, down[0]])], goals: [], screen: 'No path',
        msg: 'The traffic got to the router in VLAN 30. The router sent it back with a VLAN 10 tag, and the switch dropped it, because VLAN 10 is not allowed on the trunk. A path between VLANs needs both of them.' }
      const hops = [...up.hops, ...down]
      return { ok: true, legs: [there(hops), reply(hops)], goals: own === 30 && s.to === 'internet' ? [1] : [], screen: s.to === 'nas' ? 'Connected' : 'Online',
        msg: s.to === 'nas' ? 'The traffic used the trunk twice: up with a VLAN 30 tag, and down with a VLAN 10 tag. The tag tells each side which network the frame belongs to.'
          : `The ${s.from} got online. Its frames crossed the trunk with a VLAN ${own} tag. The router took the tag off before it sent the data to the internet.` }
    },
    math: {
      title: 'Is the trunk too slow?',
      text: 'A copy between two VLANs goes up the trunk and back down. Ethernet can send and receive at full speed at the same time, so one copy can still use the full link rate. Several copies must share it.',
      inputs: [['size', 'Size of each copy', 10, 1000, 10, 100, 'GB'], ['copies', 'Copies at the same time', 1, 8, 1, 2, ''], ['trunk', 'Trunk speed', 1, 10, 0.5, 1, 'Gb/s'], ['port', 'Device port speed', 1, 10, 0.5, 1, 'Gb/s']],
      calc: v => { const rate = copyRate(Math.min(v.trunk / v.copies, v.port))
        return [['Slowest part', v.trunk / v.copies < v.port ? 'Trunk' : 'Device ports'], ['Speed of each copy', `${Math.round(rate)} MB/s`], ['Copy time', duration(v.size * 1000 / rate)]] },
      formula: 'speed of each copy = the slower of trunk ÷ copies and device port', note: 'Each copy has its own two devices, and the router and disks are fast enough. Copies inside one VLAN on one switch do not use the trunk. The lesson leaves out the native VLAN, which is the VLAN for frames without a tag on a trunk.',
    },
  },
  {
    id: 'firewall', title: 'Firewall rules',
    overview: 'A firewall is a list of rules that allow or block traffic. This one runs on the router, so it checks only traffic that goes through the router. It reads the rules from top to bottom, and the first match wins. It is also stateful: it remembers each allowed connection and lets the replies back in.',
    intro: 'The laptop and the NAS are in VLAN 10. The camera is in VLAN 30. You want to open the camera from the laptop, but the camera must not reach the NAS.',
    parts: {
      router: { ...vlanRouter([-7.2, -2], [60, 60]), label: 'Router + firewall' }, switch: vlanSwitch([-2, -2], [165, 60]),
      nas: part('nas', [2.2, -2], [300, 60]), camera: part('camera', [5.8, 0.4], [300, 155]), laptop: part('laptop', [-2.7, 4.4], [165, 155]),
    },
    cables: {
      uplink: { a: 'router', b: 'switch', pa: 2, pb: 0, color: 'yellow' },
      lap: { a: 'switch', b: 'laptop', pa: 3, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 5, pb: 0, color: 'red' },
      camCable: { a: 'switch', b: 'camera', pa: 4, pb: 0, color: 'green' },
    },
    state: { flow: 'camera-nas', rules: 'none', stateful: true },
    controls: [
      ['Start a connection', { choice: 'flow', options: [['camera-nas', 'Camera to NAS'], ['laptop-camera', 'Laptop to camera'], ['camera-laptop', 'Camera to laptop']] }],
      ['Rules, from top to bottom', { choice: 'rules', options: [['none', 'No rules'], ['allow', 'Allow, block'], ['block', 'Block, allow']] }],
      ['Firewall memory', { toggle: 'stateful', label: 'Remember connections', on: 'On', off: 'Off' }],
    ],
    action: s => `Connect ${s.flow.replace('-', ' to ').replace('nas', 'NAS')}`,
    status: s => ['Rules', { none: 'none, so this router allows all', allow: '1. Allow all. 2. Block VLAN 30 to VLAN 10', block: '1. Block VLAN 30 to VLAN 10. 2. Allow all' }[s.rules]],
    goals: ['Block the camera from the NAS', 'Open the camera from the laptop with the block rule first', 'Put the rules in the wrong order, so that the camera gets to the NAS'],
    hints: [{ rules: 'block' }, { rules: 'block', flow: 'laptop-camera' }, { rules: 'allow' }],
    run(s) {
      const [from, to] = s.flow.split('-'), block = s.rules === 'block'
      const up = walk(this, s, from, 'router').hops, hops = [...up, ...walk(this, s, 'router', to).hops]
      if (from === 'camera' && block) return { ok: false, legs: [there(up)], goals: to === 'nas' ? [0] : [], screen: 'Camera blocked',
        msg: `The firewall dropped the request at the router. Rule 1 blocks VLAN 30 to VLAN 10, and the first match wins. ${to === 'nas' ? 'This is what you want. Now check that the laptop can still open the camera.' : 'The camera cannot start a connection to the laptop. Now start one from the laptop, and see if the camera can answer.'}` }
      if (from === 'laptop' && block && !s.stateful) return { ok: false, legs: [there(hops), { hops: back(hops).slice(0, 2), kind: 'reply' }], goals: [], screen: 'No answer',
        msg: 'The request reached the camera, but the reply was dropped at the router. Without memory, the firewall sees only traffic from VLAN 30 to VLAN 10, and rule 1 blocks that. Turn the memory on.' }
      const msg = from === 'laptop'
        ? block ? 'The camera opened. Rule 1 is only for connections from VLAN 30, so rule 2 allowed the request. The reply came back because the firewall remembers the connection.'
          : 'The camera opened. But nothing stops the camera from starting its own connections. Try camera to NAS.'
        : `The camera reached the ${to === 'nas' ? 'NAS' : 'laptop'}. ${s.rules === 'allow' ? 'Rule 1 allows all, and the first match wins, so the firewall never got to the block rule. Put the block rule first.' : 'There are no rules, and this router then passes traffic between its networks. Add a block rule.'}`
      return { ok: true, legs: [there(hops), reply(hops)], screen: from === 'laptop' ? 'Camera open' : 'Camera got through',
        goals: from === 'laptop' ? (block ? [1] : []) : to === 'nas' && s.rules === 'allow' ? [2] : [], msg }
    },
    math: {
      title: 'How many rules do you need?',
      text: 'Each pair of networks has two one-way paths, one for each side that can start a connection. You can list the paths to allow and block the rest, or list the paths to block and allow the rest.',
      inputs: [['nets', 'Networks', 3, 8, 1, 4, ''], ['open', 'One-way paths to allow', 0, 6, 1, 3, '']],
      calc: v => { const paths = v.nets * (v.nets - 1)
        return [['One-way paths', String(paths)], ['Rules, if you block the rest', String(v.open + 1)], ['Rules, if you allow the rest', String(paths - v.open + 1)]] },
      formula: 'one-way paths = networks × (networks - 1)', note: 'This counts one rule for each path, plus one last rule for the rest. "Block the rest" is safer: a path that you forget stays closed. Products differ. Some block a new network until you allow it, and a few use the last match, not the first. Read the manual of yours.',
    },
  },
] }
