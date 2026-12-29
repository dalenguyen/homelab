// Shared parts and pure network logic for all chapters. No DOM and no 3D here.

const PARTS = {
  internet: ['Internet', 'Every network outside your home. A website is a computer somewhere out there.'],
  stranger: ['Stranger', 'Any computer on the internet that is not yours. Programs called bots try open ports all day, on every public address.'],
  provider: ['Provider', 'Your internet provider\'s own router. With carrier-grade NAT (CGNAT) it shares one public address between many homes.'],
  proxy: ['Proxy', 'A reverse proxy: a program that receives web requests and passes each one to the correct app. Caddy, Traefik and Nginx are common choices. Most people run it on the server. Here it has its own box, so that you can see it.'],
  modem: ['Fibre box', 'Your provider\'s box. It turns the signal from the street into Ethernet. Some homes have a cable modem, or one box that is also the router.'],
  router: ['Router', 'Joins your home network to the internet. It gives each device a private address (DHCP) and shares one public address between all of them (NAT).'],
  switch: ['Switch', 'Adds more network ports. It learns which device is on which port, then sends each frame only where it must go.'],
  laptop: ['Laptop', 'The client: the machine that asks for things. Its screen shows the result of your last try.'],
  camera: ['Camera', 'A cheap network camera. Devices like this often get few security updates, so do not trust one with the rest of your network.'],
  nas: ['NAS', 'Network attached storage: a small computer full of disks that shares files with the other devices.'],
  mirrorNas: ['NAS', 'A small computer that shares files, here with two disks. A blue picture on a disk means that your photo is on it. A red disk has failed.'],
  usbDisk: ['USB disk', 'An external disk for a second copy. It is cheap and easy to restore from. It helps only when it is not lost together with the original.'],
  offsite: ['Off-site copy', 'Storage in another building: a cloud service, or a small NAS at the home of a friend. Its light is green for a backup, yellow for a sync.'],
  server: ['Server', 'A computer that stays on and answers requests. A used mini PC is enough for a first homelab.'],
  containers: ['Container host', 'A server that runs apps in containers. The box is the photo app. The cylinder is a volume: storage outside the container. Blue shows where the photos are.'],
  vmhost: ['Host', 'The real machine. It runs two apps, in containers or in virtual machines. Each blue layer is a kernel. Red shows what crashed.'],
  ups: ['UPS', 'A battery that takes over when the power goes out. A green light means that this device is plugged into it.'],
  monitor: ['Monitor box', 'A small computer that checks the other machines and sends alerts. Its screen is on only when the monitor runs here. Uptime Kuma is a common choice.'],
  dns: ['DNS box', 'A small computer that turns names into addresses. Pi-hole and AdGuard Home are common choices.'],
}
export const part = (type, at, d) => ({ type, label: PARTS[type][0], info: PARTS[type][1], at, d })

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
export const back = hops => hops.map(h => ({ cable: h.cable, from: h.to, to: h.from })).reverse()
export const there = (hops, kind = 'ask') => ({ hops, kind })
export const reply = hops => ({ hops: back(hops), kind: 'reply' })

export const duration = sec => {
  if (sec < 1) return 'under 1 second'
  if (sec < 90) return `${Math.round(sec)} seconds`
  if (sec < 5400) return `${Math.round(sec / 60)} minutes`
  if (sec < 172800) return `${(sec / 3600).toFixed(1)} hours`
  return `${(sec / 86400).toFixed(1)} days`
}
// About 94% of the link rate is left for file data after network headers.
export const copyRate = (gbit, diskMBs = Infinity) => Math.min(gbit * 1000 / 8 * 0.94, diskMBs)
