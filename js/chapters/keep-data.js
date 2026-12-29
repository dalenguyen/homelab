import { part, walk, back, there, reply, duration } from '../network.js'

export default { title: 'Keep your data', lessons: [
  {
    id: 'mirror', title: 'A disk fails',
    overview: 'Every disk fails one day. A mirror, also called RAID 1, writes the same data to two disks. When one disk fails, the other still has everything, so the NAS keeps working. In this model you can repair a disk with one click. In real life the data on a failed disk is usually lost, and a new disk must be filled again from the good one.',
    intro: 'Your photo is on disk 1. Disk 2 is not used yet. Make disk 1 fail and open the photo. Then try the same with a mirror.',
    parts: {
      switch: part('switch', [-2.6, -2], [100, 60]), nas: part('mirrorNas', [3, -2], [275, 60]), laptop: part('laptop', [-3.8, 4.4], [100, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 4, pb: 0, color: 'red' },
    },
    state: { layout: 'single', diskA: true, diskB: true },
    controls: [
      ['Disk layout, chosen before anything fails', { choice: 'layout', options: [['single', 'Disk 1 only'], ['mirror', 'Mirror (RAID 1)']] }],
      ['Disks', { toggle: 'diskA', label: 'Disk 1', on: 'Working', off: 'Failed' }, { toggle: 'diskB', label: 'Disk 2', on: 'Working', off: 'Failed' }],
    ],
    action: () => 'Open the photo',
    status: s => ['Storage', s.layout === 'single' ? (s.diskA ? 'Working, with no spare disk' : 'Failed') : ['Failed', 'Degraded: it works, but has no spare disk', 'Healthy: two disks with the same data'][s.diskA + s.diskB]],
    goals: ['Lose the photo when the only disk fails', 'Open the photo from a mirror with one failed disk', 'Break the mirror: make both disks fail'],
    hints: [{ diskA: false }, { layout: 'mirror', diskA: false }, { layout: 'mirror', diskA: false, diskB: false }],
    run(s) {
      const { hops } = walk(this, s, 'laptop', 'nas')
      const mirror = s.layout === 'mirror', working = s.diskA + s.diskB
      if (!s.diskA && !(mirror && s.diskB)) return { ok: false, legs: [there(hops), { hops: back(hops), kind: 'refuse' }], goals: [mirror ? 2 : 0], screen: 'Photo lost',
        msg: mirror ? 'Both disks failed, so no copy is left on this NAS. A mirror of two disks survives one failure, not two. Replace a failed disk quickly, and keep a backup somewhere else.'
          : 'The network is fine, but the NAS cannot read the photo. Its only disk failed. Choose the mirror and try the same failure.' }
      return { ok: true, legs: [there(hops), reply(hops)], goals: mirror && working === 1 ? [1] : [], screen: 'Photo open',
        msg: !mirror ? 'The photo opened from disk 1. There is no second copy: if disk 1 fails, the photo is gone.'
          : working === 1 ? `The photo opened from disk ${s.diskA ? 1 : 2}. The mirror is now "degraded": it works, but one more failure loses everything. Replace the failed disk.`
            : 'The photo opened. Both disks have the same data, so either one can fail. Make one fail and try again.' }
    },
    math: {
      title: 'What does a mirror cost?',
      text: 'A mirror of two equal disks gives you the space of one. After you replace a failed disk, the NAS copies the data to the new one. This is called a rebuild. Until it ends, there is no spare disk.',
      inputs: [['size', 'Size of each disk', 1, 24, 1, 8, 'TB'], ['speed', 'Average disk speed', 80, 280, 10, 180, 'MB/s']],
      calc: v => [['Space you buy', `${v.size * 2} TB`], ['Space you can use', `${v.size} TB`], ['Shortest full rebuild', duration(v.size * 1e6 / v.speed)]],
      formula: 'rebuild time = disk size ÷ disk speed', note: 'A real rebuild is slower when people use the NAS. Some systems, such as ZFS, copy only the used space, so they can finish sooner.',
    },
  },
  {
    id: 'snapshot', title: 'RAID is not a backup',
    overview: 'A mirror copies every change to both disks at once, and a deletion is a change. A snapshot is different: it is a saved, read-only view of the files at one moment. It can bring a deleted file back. But a snapshot is kept on the same disks, so it is lost when the NAS is lost. Many NAS systems also have a recycle bin for deleted files. This model has none.',
    intro: 'This NAS has a healthy mirror. Delete the photo and look for it. Then see what a snapshot can do, and what it cannot.',
    parts: {
      switch: part('switch', [-2.6, -2], [100, 60]), nas: part('mirrorNas', [3, -2], [275, 60]), laptop: part('laptop', [-3.8, 4.4], [100, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 4, pb: 0, color: 'red' },
    },
    state: { snap: false, event: 'none', from: 'live' },
    controls: [
      ['Last night', { toggle: 'snap', label: 'Snapshot of the photos', on: 'Taken', off: 'Not taken' }],
      ['Today', { choice: 'event', options: [['none', 'All is well'], ['deleted', 'Photo deleted'], ['lost', 'NAS stolen']] }],
      ['Look in', { choice: 'from', options: [['live', 'Photo folder'], ['snapshot', 'Snapshot']] }],
    ],
    action: s => s.from === 'live' ? 'Open the photo' : 'Open the photo from the snapshot',
    status: s => ['On the NAS', s.event === 'lost' ? 'Nothing: the NAS is gone' : `${s.event === 'deleted' ? 'No photo' : 'Photo on both disks'}, ${s.snap ? 'one snapshot' : 'no snapshot'}`],
    goals: ['Delete the photo, and see that the mirror does not help', 'Get the deleted photo back from a snapshot', 'Take a snapshot, then lose it together with the NAS'],
    hints: [{ event: 'deleted' }, { snap: true, event: 'deleted', from: 'snapshot' }, { snap: true, event: 'lost' }],
    run(s) {
      const { hops, blocked } = walk(this, { ...s, nasOn: s.event !== 'lost' }, 'laptop', 'nas')
      if (blocked) return { ok: false, legs: [there(hops)], goals: s.snap ? [2] : [], screen: 'No answer',
        msg: `No answer: the NAS is gone, with both disks. ${s.snap ? 'The snapshot was on those disks, so it is gone too.' : 'A snapshot would be gone too. Take one and see.'} Only a copy on another device can help now.` }
      const no = { hops: back(hops), kind: 'refuse' }
      if (s.from === 'snapshot') return s.snap
        ? { ok: true, legs: [there(hops), reply(hops)], goals: s.event === 'deleted' ? [1] : [], screen: s.event === 'deleted' ? 'Photo is back' : 'Photo open',
          msg: s.event === 'deleted' ? 'The photo is back. The snapshot from last night still had it, because a snapshot does not change when the files change. Now see what happens when the NAS is stolen.'
            : 'The snapshot shows the photo as it was last night. Delete the photo and try again.' }
        : { ok: false, legs: [there(hops), no], goals: [], screen: 'No snapshot',
          msg: 'There is no snapshot to look in. You must take it before the file is deleted, so set a schedule on the NAS. Turn on the one from last night and try again.' }
      if (s.event === 'deleted') return { ok: false, legs: [there(hops), no], goals: [0], screen: 'Photo not found',
        msg: 'The photo is gone from both disks. The mirror did its job: it copied the deletion too. RAID keeps the NAS running when a disk fails. It does not keep old versions of your files.' }
      return { ok: true, legs: [there(hops), reply(hops)], goals: [], screen: 'Photo open', msg: 'The photo opened. Both disks have it. Now delete it and look again.' }
    },
    math: {
      title: 'How much space do snapshots use?',
      text: 'A new snapshot uses almost no space, because it shares its data with the live files. It grows when you delete or overwrite files, because the NAS must keep the old data. New files add nothing extra.',
      inputs: [['change', 'Data deleted or overwritten', 1, 100, 1, 5, 'GB a day'], ['days', 'Keep snapshots for', 1, 90, 1, 30, 'days']],
      calc: v => [['Extra space, about', `${v.change * v.days} GB`], ['How far back you can go', `${v.days} ${v.days === 1 ? 'day' : 'days'}`]],
      formula: 'extra space = data changed in a day × days kept', note: 'This is an estimate for one snapshot a day. When you delete a file, its space is free only after the last snapshot that holds it is removed.',
    },
  },
  {
    id: 'three-copies', title: 'Three copies, two devices, one away',
    overview: 'The 3-2-1 rule: keep three copies in total, on two kinds of device, with one copy in another building. The original counts as one. A sync is not a backup: it makes the other side the same, so it copies your deletions too. A backup keeps older versions. Many sync services keep deleted files for a limited time, but the one in this model does not. After the fire, the model still shows your laptop and router, so that you can see the path. In real life you would restore from another place.',
    intro: 'The photos are on the NAS, and a sync service copies every change to another building. Choose your copies, choose a disaster, then try to get the photo back.',
    parts: {
      away: part('offsite', [-8.8, -3], [48, 60]), internet: part('internet', [-4.2, -3], [138, 60]),
      router: part('router', [0.2, -3], [222, 60]), nas: part('mirrorNas', [4.8, -3], [312, 60]),
      usb: part('usbDisk', [-6, 4.4], [100, 155]), laptop: part('laptop', [-0.8, 4.4], [222, 155]),
    },
    cables: {
      awayLine: { a: 'away', b: 'internet', pa: 0, pb: 0, color: 'fibre' },
      street: { a: 'internet', b: 'router', pa: 0, pb: 0, color: 'fibre' },
      lan: { a: 'router', b: 'laptop', pa: 2, pb: 1, color: 'blue' },
      nasCable: { a: 'router', b: 'nas', pa: 3, pb: 0, color: 'red' },
      usbCable: { a: 'usb', b: 'laptop', pa: 0, pb: 0, color: 'yellow' },
    },
    state: { usbCopy: false, away: 'sync', event: 'deleted' },
    controls: [
      ['Copy at home', { toggle: 'usbCopy', label: 'Nightly backup to the USB disk', on: 'Yes', off: 'No' }],
      ['Copy in another building', { choice: 'away', options: [['none', 'None'], ['sync', 'Sync'], ['backup', 'Backup']] }],
      ['Disaster', { choice: 'event', options: [['deleted', 'Photo deleted'], ['lost', 'NAS destroyed'], ['fire', 'House fire']] }],
    ],
    action: () => 'Get the photo back',
    status: s => ['Your copies', ['NAS', ...(s.usbCopy ? ['USB disk'] : []), ...(s.away === 'none' ? [] : [`off-site ${s.away}`])].join(' + ') + (s.usbCopy && s.away === 'backup' ? '. This is 3-2-1.' : '')],
    goals: ['Lose a deleted photo because your only other copy is a sync', 'Get the photo back after the NAS is destroyed', 'Complete 3-2-1, then get the photo back after a house fire'],
    hints: [{}, { event: 'lost' }, { usbCopy: true, away: 'backup', event: 'fire' }],
    run(s) {
      const what = { deleted: 'The photo is deleted from the NAS.', lost: 'The NAS and both its disks are destroyed.', fire: `The fire destroyed the NAS${s.usbCopy ? ' and the USB disk' : ''}.` }[s.event]
      const usb = walk(this, s, 'laptop', 'usb').hops, away = walk(this, s, 'laptop', 'away').hops
      const nas = walk(this, { ...s, nasOn: s.event === 'deleted' }, 'laptop', 'nas').hops
      if (s.usbCopy && s.event !== 'fire') return { ok: true, legs: [there(usb), reply(usb)], goals: s.event === 'lost' ? [1] : [], screen: 'Photo is back',
        msg: `${what} The backup on the USB disk still has the photo from last night. A copy at home is usually the fastest to restore. Now try the house fire.` }
      if (s.away === 'none') return { ok: false, legs: [there(nas), ...(s.event === 'deleted' ? [{ hops: back(nas), kind: 'refuse' }] : [])], goals: [], screen: 'Photo lost',
        msg: `${what} ${s.event === 'fire' && s.usbCopy ? 'Two copies in one house are lost together. Add a copy in another building.' : 'There is no other copy, so the photo is lost. Add a backup and try again.'}` }
      if (s.away === 'sync' && s.event === 'deleted') return { ok: false, legs: [there(away), { hops: back(away), kind: 'refuse' }], goals: [0], screen: 'Photo lost',
        msg: 'The sync copied the deletion, so the photo is gone from the other building too. A sync is not a backup. Change it to a backup, which keeps older versions.' }
      return { ok: true, legs: [there(away), reply(away)], screen: 'Photo is back',
        goals: [...(s.event === 'lost' ? [1] : []), ...(s.event === 'fire' && s.usbCopy && s.away === 'backup' ? [2] : [])],
        msg: `${what} ${s.event === 'deleted' ? 'The off-site backup keeps older versions' : 'The off-site copy is safe in another building'}, so the photo came back. ${s.away === 'sync' ? 'A sync helped this time, but it does not protect you from a deletion. Change it to a backup.'
          : s.usbCopy ? 'Three copies, two kinds of device, one away: this plan passes all three tests.' : 'You have only two copies. Add the USB disk to complete 3-2-1.'}` }
    },
    math: {
      title: 'How long does the off-site copy take?',
      text: 'The first off-site backup sends everything, and home upload is often much slower than download. After that, the backup sends only what changed.',
      inputs: [['size', 'All your data', 10, 4000, 10, 500, 'GB'], ['change', 'Changed each day', 1, 100, 1, 5, 'GB'], ['up', 'Upload speed', 5, 1000, 5, 40, 'Mb/s']],
      calc: v => [['First backup', duration(v.size * 8000 / v.up)], ['Each daily backup', duration(v.change * 8000 / v.up)]],
      formula: 'time = data × 8 ÷ upload speed', note: 'This uses the full line speed, so a real backup takes longer. If the first backup takes too long, some people make it at home on a disk, then carry the disk to the other building.',
    },
  },
  {
    id: 'restore', title: 'Test the restore',
    overview: 'A backup job can stop, or miss a folder, and nobody notices. The only proof is a restore: get a file back, open it, and look at its date. The age of the backup is the work you lose. The time to copy the data back is a separate question.',
    intro: 'The NAS now runs a backup job to a USB disk. Choose what is wrong with the job. Compare what the last report says with what a restore shows.',
    parts: {
      switch: part('switch', [-4.6, -2], [70, 60]), nas: part('mirrorNas', [0.4, -2], [190, 60]),
      usb: part('usbDisk', [4.8, -2], [310, 60]), laptop: part('laptop', [-5.8, 4.4], [70, 155]),
    },
    cables: {
      lap: { a: 'switch', b: 'laptop', pa: 1, pb: 1, color: 'blue' },
      nasCable: { a: 'switch', b: 'nas', pa: 4, pb: 0, color: 'red' },
      usbCable: { a: 'nas', b: 'usb', pa: 1, pb: 0, color: 'yellow' },
    },
    state: { check: 'report', job: 'good', every: 'day' },
    controls: [
      ['How you check', { choice: 'check', options: [['report', 'Read the last report'], ['restore', 'Restore a photo']] }],
      ['The backup job', { choice: 'job', options: [['good', 'Works'], ['stopped', 'Stopped'], ['folder', 'Misses a folder']] }],
      ['Schedule', { choice: 'every', options: [['day', 'Every night'], ['week', 'Every Sunday']] }],
    ],
    action: s => s.check === 'report' ? 'Read the last report' : 'Restore a photo',
    status: s => ['Schedule says', s.every === 'day' ? 'The last run was due 12 hours ago' : 'The last run was due 4 days ago'],
    goals: ['Restore a photo from a job that works', 'Find out by a restore that the job stopped', 'Find out by a restore that the job misses your photos'],
    hints: [{ check: 'restore' }, { check: 'restore', job: 'stopped' }, { check: 'restore', job: 'folder' }],
    run(s) {
      if (s.check === 'report') {
        const { hops } = walk(this, s, 'laptop', 'nas')
        return { ok: true, legs: [there(hops), reply(hops)], goals: [], screen: 'Report: success',
          msg: 'The last report says "success". This simple report does not show its date or the folders in the backup. A job that no longer runs sends no error. Restore a photo to know more.' }
      }
      const { hops } = walk(this, s, 'laptop', 'usb')
      if (s.job === 'folder') return { ok: false, legs: [there(hops), { hops: back(hops), kind: 'refuse' }], goals: [2], screen: 'Not in backup',
        msg: 'The photo is not in the backup. The job worked and reported success, but nobody added the photo folder to it. Add the folder, run the job, and test again.' }
      if (s.job === 'stopped') return { ok: false, legs: [there(hops), reply(hops)], goals: [1], screen: '23 days old',
        msg: 'The photo came back, but this backup is 23 days old. The job stopped then, and sent no error. If the NAS failed now, you would lose 23 days of work. Repair the job, and set an alert for when no backup arrives.' }
      return { ok: true, legs: [there(hops), reply(hops)], goals: [0], screen: s.every === 'day' ? '12 hours old' : '4 days old',
        msg: `The photo came back and it opens. This backup is ${s.every === 'day' ? '12 hours' : '4 days'} old, so newer work is not in it. ${s.every === 'day' ? 'Is that good enough for you? If not, run the job more often.' : 'A nightly job would lose less.'}` }
    },
    math: {
      title: 'How much can you lose, and how long to recover?',
      text: 'These are two separate limits that you choose. The recovery point objective (RPO) is how much recent work you accept to lose. The recovery time objective (RTO) is how long you accept to wait until all works again.',
      inputs: [['gap', 'Time between backups', 1, 168, 1, 24, 'hours'], ['size', 'Data to restore', 10, 4000, 10, 500, 'GB'], ['speed', 'Restore speed', 5, 200, 5, 100, 'MB/s']],
      calc: v => [['Most work you can lose', duration(v.gap * 3600)], ['Time to copy the data back', duration(v.size * 1000 / v.speed)]],
      formula: 'loss = time between backups; copy time = data ÷ restore speed', note: 'If a backup takes long to run, add that time to the loss. For the full recovery, add the time to notice the problem, buy parts and set up the NAS.',
    },
  },
] }
