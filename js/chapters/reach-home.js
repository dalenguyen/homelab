import { part, walk, back, there, reply, duration } from '../network.js'

const away = (at, d) => ({ ...part('laptop', at, d), label: 'Laptop (away)', info: 'Your laptop, far from home. It is not on your home network. Its cable here stands for hotel Wi-Fi or a mobile network.' })
const web = (at, d) => ({ ...part('internet', at, d), type: 'web' })
const upTo = (hops, id) => hops.slice(0, hops.findIndex(h => h.to === id) + 1)
const refuse = hops => ({ hops: back(hops), kind: 'refuse' })
// Tailscale: the server and the laptop both connect outward first.
const meet = l => ['server', 'laptop'].map(id => there(walk(l, {}, id, 'internet').hops, 'dns'))
const years = sec => sec < 31536000 ? duration(sec) : `${Math.round(sec / 31536000).toLocaleString('en')} years`

export default { title: 'Reach home from away', lessons: [
  {
    id: 'forward', title: 'Open a port',
    overview: 'Your router lets answers in, but it drops traffic from the internet that nobody at home asked for. A port forward is an exception to that rule: it sends one port to one server. The rule does not check who is calling, so everybody on the internet can use it. The lesson leaves out one thing: your public address can change. Dynamic DNS is a name that follows it.',
    intro: 'You are away, and you want to open the media app at home. Try it, then add a port forward. After that, try it as a stranger.',
    parts: {
      internet: web([-5.6, -2], [50, 60]), router: part('router', [-0.8, -2], [180, 60]),
      server: part('server', [4, -2], [310, 60]),
      laptop: away([-7.4, 4.4], [50, 150]), stranger: part('stranger', [-2, 5.4], [180, 150]),
    },
    cables: {
      strangerLine: { a: 'stranger', b: 'internet', pa: 0, pb: 1, color: 'red' },
      street: { a: 'internet', b: 'router', pa: 2, pb: 0, color: 'fibre' },
      lap: { a: 'internet', b: 'laptop', pa: 0, pb: 1, color: 'blue' },
      srv: { a: 'router', b: 'server', pa: 3, pb: 0, color: 'yellow' },
    },
    state: { who: 'you', forward: false, login: false, media: true },
    controls: [
      ['Who tries to get in', { choice: 'who', options: [['you', 'You'], ['stranger', 'A stranger']] }],
      ['Router', { toggle: 'forward', label: 'Forward port 8096 to the server', on: 'On', off: 'Off' }],
      ['Media app', { toggle: 'login', label: 'Ask for a password', on: 'On', off: 'Off' }],
    ],
    action: s => s.who === 'you' ? 'Open the media app from away' : 'Try the port as a stranger',
    status: s => ['Open to the internet', !s.forward ? 'Nothing' : `Port 8096, ${s.login ? 'with a login' : 'with no login'}`],
    goals: ['Open the media app from away', 'See a stranger open your app', 'Keep the port open, but stop the stranger with a login'],
    hints: [{ forward: true }, { forward: true, who: 'stranger' }, { forward: true, who: 'stranger', login: true }],
    run(s) {
      const you = s.who === 'you', { hops } = walk(this, s, you ? 'laptop' : 'stranger', 'server')
      if (!s.forward) return { ok: !you, legs: [there(upTo(hops, 'router'))], goals: [], screen: you ? 'Timed out' : 'Stranger blocked',
        msg: `The router dropped the request. Nobody at home asked for this traffic, and no rule says where to send it. ${you ? 'The router cannot know that it is you. Add a port forward.' : 'This is the safe start position of a home router.'}` }
      if (you) return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: 'App open',
        msg: `The app opened. The router sent port 8096 to the server. ${s.login ? 'You typed your password, but this is plain HTTP, so others on the way can read it. Lesson 4 adds HTTPS.' : 'It asked for no password. Now try the same port as a stranger.'}` }
      if (s.login) return { ok: true, legs: [there(hops), refuse(hops)], goals: [2], screen: 'Stranger blocked',
        msg: 'The stranger got to the login page and stopped there. The port is still open, so the login is your only guard. A weak password or a bug in the app is enough to get past it.' }
      return { ok: false, legs: [there(hops), reply(hops)], goals: [1], screen: 'Stranger got in',
        msg: 'The stranger opened your app. A port forward works for everybody, not only for you. Turn on the password.' }
    },
    math: {
      title: 'How long does a password hold?',
      text: 'When a port is open, bots can guess passwords all day. Each extra letter makes the work 26 times longer. This is for a password of random small letters.',
      inputs: [['length', 'Password length', 3, 12, 1, 6, 'letters'], ['rate', 'Guesses', 1, 1000, 1, 10, 'per second']],
      calc: v => [['Possible passwords', (26 ** v.length).toLocaleString('en')], ['Average time to guess it', years(26 ** v.length / 2 / v.rate)]],
      formula: 'average time = 26 ^ length ÷ 2 ÷ guesses per second', note: 'A real word, or a password that leaked from another site, falls much sooner. Bots try those first.',
    },
  },
  {
    id: 'cgnat', title: 'When a port forward cannot work',
    overview: 'Many providers do not give each home its own public address. They put many homes behind one address. This is carrier-grade NAT (CGNAT). A request from outside stops at the provider\'s router, so a rule on your router never sees it. The way around this is to connect from the inside out. Tailscale does that: it is an app on both devices that builds a private, encrypted network between them. ZeroTier and NetBird are other tools of this type.',
    intro: 'Your provider uses CGNAT. Add the port forward and see if it helps. Then try Tailscale.',
    parts: {
      internet: web([-5.6, -2], [45, 60]), provider: part('provider', [-1.9, -2], [140, 60]), router: part('router', [1.6, -2], [232, 60]),
      server: part('server', [5.6, -2], [318, 60]), laptop: away([-7.4, 4.4], [45, 150]),
    },
    cables: {
      street: { a: 'internet', b: 'provider', pa: 2, pb: 0, color: 'fibre' },
      wan: { a: 'provider', b: 'router', pa: 1, pb: 0, color: 'yellow' },
      lap: { a: 'internet', b: 'laptop', pa: 0, pb: 1, color: 'blue' },
      srv: { a: 'router', b: 'server', pa: 3, pb: 0, color: 'red' },
    },
    state: { by: 'public', forward: false, tailscale: false, address: 'shared', media: true },
    controls: [
      ['Connect to', { choice: 'by', options: [['public', 'Public address'], ['tailscale', 'Tailscale address']] }],
      ['Router', { toggle: 'forward', label: 'Forward port 8096 to the server', on: 'On', off: 'Off' }],
      ['Laptop and server', { toggle: 'tailscale', label: 'Tailscale on both devices', on: 'Running', off: 'Stopped' }],
      ['Your provider gives you', { choice: 'address', options: [['shared', 'Shared (CGNAT)'], ['own', 'Own public address']] }],
    ],
    action: () => 'Open the media app from away',
    status: s => ['Internet address of your router', s.address === 'shared' ? '100.72.10.5, not public' : '203.0.113.7, public'],
    goals: ['See a port forward fail behind CGNAT', 'Get in despite CGNAT, with the port forward off', 'Get your own public address, and use the port forward'],
    hints: [{ forward: true }, { by: 'tailscale', tailscale: true }, { address: 'own', forward: true }],
    run(s) {
      const { hops } = walk(this, s, 'laptop', 'server'), shared = s.address === 'shared'
      if (s.by === 'tailscale') {
        if (!s.tailscale) return { ok: false, legs: [], goals: [], screen: 'No route',
          msg: 'A Tailscale address works only between devices that run Tailscale. Start it on both devices.' }
        return { ok: true, legs: [...meet(this), there(hops), reply(hops)], goals: shared && !s.forward ? [1] : [], screen: 'App open',
          msg: `The app opened. First both devices connected outward, and Tailscale helped them find each other. The outward traffic from home made a way back in${shared ? ', also through CGNAT' : ''}. ${s.forward ? 'It did not use the port forward, so you can turn that off.' : 'No port forward was needed.'}` }
      }
      if (shared) return { ok: false, legs: [there(upTo(hops, 'provider'))], goals: s.forward ? [0] : [], screen: 'Timed out',
        msg: `The provider's router dropped the request. The public address is on that router, and many homes share it. ${s.forward ? 'Your port forward is correct, but the request never gets to it. Try Tailscale.' : 'Your own router never saw it. Turn on the port forward and see if that helps.'}` }
      if (!s.forward) return { ok: false, legs: [there(upTo(hops, 'router'))], goals: [], screen: 'Timed out',
        msg: 'Now the request gets to your router, because the public address is yours. The router dropped it, because there is no port forward.' }
      return { ok: true, legs: [there(hops), reply(hops)], goals: [2], screen: 'App open',
        msg: 'The app opened. The public address is on your router now, so the port forward works. Some providers give you one if you ask. The port is also open to everybody, as in lesson 1.' }
    },
    math: {
      title: 'How many homes share one address?',
      text: 'NAT uses port numbers to keep connections apart. One address has 65,536 ports, and providers usually do not use the first 1,024. If each home gets a fixed block of ports, the rest is a simple division. To check your own line, look at the internet address in your router. If it is from 100.64.0.0 to 100.127.255.255, you are behind CGNAT. Tailscale gives its own addresses from the same range, but you see those on your devices, not in the router.',
      inputs: [['homes', 'Homes', 1000, 100000, 1000, 20000, ''], ['block', 'Ports for each home', 256, 8192, 256, 2048, '']],
      calc: v => { const n = Math.floor(64512 / v.block); return [['Homes on one address', String(n)], ['Public addresses needed', Math.ceil(v.homes / n).toLocaleString('en')]] },
      formula: 'homes on one address = 64,512 ÷ ports for each home', note: 'This is about IPv4. Some providers use other private ranges for CGNAT. Many also give you IPv6, which needs no NAT. Then you can allow the traffic in the router\'s IPv6 firewall, if the network where you are also has IPv6.',
    },
  },
  {
    id: 'vpn', title: 'Use a VPN',
    overview: 'A VPN is an encrypted tunnel to your home. Only a device with the correct key gets in, and the apps are not open to the internet. WireGuard is a VPN that you can run yourself, but it needs one UDP port that the internet can reach. Tailscale also uses WireGuard to encrypt the traffic, but it needs no open port. In return, you depend on an outside company and its login. Its coordination server passes public keys between your devices and helps them find each other. The private keys stay on the devices. If the devices cannot make a direct path, a relay passes the traffic on. The relay cannot read it. Headscale is a coordination server that you can run yourself.',
    intro: 'WireGuard runs on the server, but its port is closed. Open the port and get in. Then compare it with Tailscale, also behind CGNAT.',
    parts: {
      internet: web([-5.6, -2], [45, 60]), provider: part('provider', [-1.9, -2], [140, 60]), router: part('router', [1.6, -2], [232, 60]),
      server: part('server', [5.6, -2], [318, 60]), laptop: away([-7.4, 4.4], [45, 150]), stranger: part('stranger', [-2, 5.4], [140, 150]),
    },
    cables: {
      strangerLine: { a: 'stranger', b: 'internet', pa: 0, pb: 1, color: 'red' },
      street: { a: 'internet', b: 'provider', pa: 2, pb: 0, color: 'fibre' },
      wan: { a: 'provider', b: 'router', pa: 1, pb: 0, color: 'yellow' },
      lap: { a: 'internet', b: 'laptop', pa: 0, pb: 1, color: 'blue' },
      srv: { a: 'router', b: 'server', pa: 3, pb: 0, color: 'red' },
    },
    state: { who: 'you', vpn: 'wireguard', udp: false, address: 'own', media: true },
    controls: [
      ['Who tries to get in', { choice: 'who', options: [['you', 'You, with a key'], ['stranger', 'A stranger']] }],
      ['VPN', { choice: 'vpn', options: [['wireguard', 'Own WireGuard'], ['tailscale', 'Tailscale']] }],
      ['Router', { toggle: 'udp', label: 'Forward UDP port 51820 to the server', on: 'On', off: 'Off' }],
      ['Your provider gives you', { choice: 'address', options: [['own', 'Own public address'], ['shared', 'Shared (CGNAT)']] }],
    ],
    action: s => s.who === 'you' ? 'Open the media app through the VPN' : 'Try to get in without a key',
    status: s => ['Open to the internet', !s.udp ? 'Nothing' : s.address === 'shared' ? 'Nothing, CGNAT stops it first' : 'UDP port 51820, not the apps'],
    goals: ['Get in with your own WireGuard', 'Let a stranger reach WireGuard, and see what comes back', 'Get in behind CGNAT, with no open port'],
    hints: [{ udp: true }, { who: 'stranger', udp: true }, { vpn: 'tailscale', address: 'shared' }],
    run(s) {
      const you = s.who === 'you', shared = s.address === 'shared', wg = s.vpn === 'wireguard'
      const { hops } = walk(this, s, you ? 'laptop' : 'stranger', 'server')
      if (you && !wg) return { ok: true, legs: [...meet(this), there(hops), reply(hops)], goals: shared && !s.udp ? [2] : [], screen: 'App open',
        msg: `You are in. Both devices connected outward, so Tailscale needs no open port${shared ? ' and works behind CGNAT' : ''}. ${s.udp ? 'You can turn the port forward off.' : 'The cost: you depend on an outside company, and somebody who takes over that login could add a device.'}` }
      const stop = shared ? 'provider' : s.udp ? null : 'router'
      if (stop) return { ok: !you, legs: [there(upTo(hops, stop))], goals: [], screen: you ? 'Timed out' : 'Stranger blocked',
        msg: `${shared ? 'The provider\'s router dropped the packet, because of CGNAT.' : 'Your router dropped the packet, because no port is open.'} ${!you ? `The stranger never got to the server.${wg && !shared ? ' Open the UDP port and try again.' : ''}` : shared ? 'Your own WireGuard needs a port that the internet can reach, and here there is none. Tailscale can work here.' : 'WireGuard needs one UDP port. Turn on the port forward.'}` }
      if (you) return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: 'App open',
        msg: 'You are in. WireGuard knows your laptop\'s key, so it opened the tunnel. The media app is not open to the internet: only the VPN port is.' }
      if (!wg) return { ok: true, legs: [there(hops)], goals: [], screen: 'Stranger blocked',
        msg: 'The packet came through the open port, but WireGuard on port 51820 is not in use now, so the stranger did not get in. Tailscale does not need this port forward. Turn it off.' }
      return { ok: true, legs: [there(hops)], goals: [1], screen: 'Stranger blocked',
        msg: 'Nothing came back. The packet got to WireGuard, but it had no valid key, so WireGuard dropped it and stayed silent. The stranger cannot tell that a VPN is there.' }
    },
    math: {
      title: 'How fast is it from away?',
      text: 'A file from home leaves through your home upload, which is often much slower than the download. The slower of the two lines sets the speed.',
      inputs: [['size', 'File size', 0.5, 50, 0.5, 4, 'GB'], ['up', 'Home upload', 5, 1000, 5, 20, 'Mb/s'], ['down', 'Download where you are', 5, 1000, 5, 50, 'Mb/s']],
      calc: v => [['Slowest part', v.up === v.down ? 'Both are equal' : v.up < v.down ? 'Home upload' : 'Download where you are'], ['File speed', `${(Math.min(v.up, v.down) * 0.92 / 8).toFixed(1)} MB/s`], ['Time', duration(v.size * 8000 / (Math.min(v.up, v.down) * 0.92))]],
      formula: 'time = file size × 8 ÷ (slower line × 0.92)', note: 'About 8% goes to network and WireGuard headers. If Tailscale finds no direct path, it uses a relay, and that can be slower.',
    },
  },
  {
    id: 'proxy', title: 'One door for many apps',
    overview: 'A reverse proxy is one front door for all your web apps. It receives HTTPS on port 443, removes the encryption, reads the name in the request, and passes the request to the correct app. Here that last step, inside your home, is plain HTTP. The error tells you which part failed. A proxy alone does not add a login: everybody can still reach each app that it serves.',
    intro: 'The router already forwards port 443 to the proxy, but the proxy is off. Turn it on, then open each name.',
    parts: {
      internet: web([-5.6, -2], [45, 60]), router: part('router', [-1.4, -2], [135, 60]), proxy: part('proxy', [2.2, -2], [228, 60]),
      server: part('server', [5.8, -2], [318, 60]), laptop: away([-7.4, 4.4], [45, 150]),
    },
    cables: {
      street: { a: 'internet', b: 'router', pa: 2, pb: 0, color: 'fibre' },
      lap: { a: 'internet', b: 'laptop', pa: 0, pb: 1, color: 'blue' },
      door: { a: 'router', b: 'proxy', pa: 3, pb: 0, color: 'yellow' },
      srv: { a: 'proxy', b: 'server', pa: 1, pb: 0, color: 'red' },
    },
    state: { name: 'media', proxyOn: false, media: true, photos: false },
    controls: [
      ['Name to open, before .example.com', { choice: 'name', options: [['media', 'media'], ['photos', 'photos'], ['games', 'games']] }],
      ['Proxy power', { choice: 'proxyOn', options: [[false, 'Off'], [true, 'On']] }],
      ['Apps on the server', { toggle: 'media', label: 'Media app', on: 'Running', off: 'Stopped' }, { toggle: 'photos', label: 'Photo app', on: 'Running', off: 'Stopped' }],
    ],
    action: s => `Open https://${s.name}.example.com`,
    status: () => ['Names the proxy knows', 'media and photos'],
    goals: ['Open an app by its name', 'Get error 502 from the proxy', 'Get error 404 from the proxy'],
    hints: [{ proxyOn: true }, { proxyOn: true, name: 'photos' }, { proxyOn: true, name: 'games' }],
    run(s) {
      const { hops, blocked } = walk(this, s, 'laptop', 'proxy'), app = s.name === 'media' ? 'media' : 'photo'
      if (blocked) return { ok: false, legs: [there(hops)], goals: [], screen: 'Timed out',
        msg: 'No answer. The proxy is off, so no name works, even if the apps are fine. That is the price of one door. Turn the proxy on.' }
      if (s.name === 'games') return { ok: false, legs: [there(hops), refuse(hops)], goals: [2], screen: 'Error 404',
        msg: 'Error 404: not found. The proxy answered, but it has no rule for the name "games". It did not ask the server. Add a rule in the proxy, or correct the name. Some proxies show a default page instead.' }
      const inside = walk(this, s, 'proxy', 'server').hops
      if (!s[s.name]) return { ok: false, legs: [there(hops), there(inside), refuse(inside), refuse(hops)], goals: [1], screen: 'Error 502',
        msg: `Error 502: bad gateway. The proxy knows the name, but the ${app} app did not accept the connection. The proxy is fine. Start the ${app} app.` }
      return { ok: true, legs: [there(hops), there(inside), reply(inside), reply(hops)], goals: [0], screen: 'App open',
        msg: `The ${app} app opened. The proxy read the name and passed the request to the correct app. Only port 443 is open, but a stranger can open this name too, so the app still needs a login.` }
    },
    math: {
      title: 'When do you renew the certificate?',
      text: 'HTTPS needs a certificate, a file that proves that the name is yours. It has an end date. Many proxies renew it by themselves when about one third of its life is left. The lesson leaves out two things: public DNS records that point all three names to your home, and one certificate that covers them all.',
      inputs: [['life', 'Certificate life', 6, 200, 1, 90, 'days']],
      calc: v => [['Renew after', `${Math.round(v.life * 2 / 3)} days`], ['Renewals in a year', String(Math.ceil(365 / (v.life * 2 / 3)))], ['Time left to repair a failed renewal', `${Math.round(v.life / 3)} days`]],
      formula: 'renew after = certificate life × 2 ÷ 3', note: 'Free certificates often last 90 days or less. Let the proxy do this work, and set an alert if it fails.',
    },
  },
] }
