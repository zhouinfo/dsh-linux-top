/**
 * Parser and sampling tests for the system monitor collector.
 *
 * The parser cases use fixtures so they stay stable on any machine; the last
 * group samples this host's real `/proc` and only asserts invariants that hold
 * for any Linux kernel.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createMonitor,
  parseCpuStat,
  parseDiskstats,
  parseMeminfo,
  parseMounts,
  parseNetDev,
  parsePasswd,
  parseProcessStat,
  parseProcessStatus,
  selectFilesystems,
} from '../lib/collector.js'

const CPU_FIXTURE = [
  'cpu  100 20 30 800 10 5 5 0 0 0',
  'cpu0 60 10 20 400 5 3 2 0 0 0',
  'cpu1 40 10 10 400 5 2 3 0 0 0',
  'intr 123 456',
  '',
].join('\n')

const MEMINFO_FIXTURE = [
  'MemTotal:        1976820 kB',
  'MemFree:          153328 kB',
  'MemAvailable:     819524 kB',
  'Buffers:           31464 kB',
  'Cached:           703932 kB',
  'SwapTotal:             0 kB',
  'SwapFree:              0 kB',
  'HugePages_Total:       0',
  '',
].join('\n')

const NET_FIXTURE = [
  'Inter-|   Receive                                                |  Transmit',
  ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
  '    lo: 1000 10 0 0 0 0 0 0 1000 10 0 0 0 0 0 0',
  '  eth0: 5000 50 1 2 0 0 0 0 9000 90 3 4 0 0 0 0',
  '',
].join('\n')

const DISKSTATS_FIXTURE = [
  '   7       0 loop0 12 0 116 7 0 0 0 0 0 12 7 0 0 0 0 0 0',
  ' 253       0 vda 100 0 2000 30 50 0 4000 60 0 90 100 0 0 0 0 0 0',
  '',
].join('\n')

const MOUNTS_FIXTURE = [
  'proc /proc proc rw,nosuid 0 0',
  'sysfs /sys sysfs rw 0 0',
  'tmpfs /run tmpfs rw 0 0',
  '/dev/vda1 / ext4 rw 0 0',
  '/dev/vda2 /var/lib ext4 rw 0 0',
  '/dev/loop3 /snap/core/1 squashfs ro 0 0',
  'overlay /var/lib/docker/overlay2/x overlay rw 0 0',
  '',
].join('\n')

test('parseCpuStat keeps the aggregate and every core', () => {
  const parsed = parseCpuStat(CPU_FIXTURE)
  assert.equal(parsed.total.name, 'cpu')
  assert.equal(parsed.total.total, 100 + 20 + 30 + 800 + 10 + 5 + 5)
  assert.equal(parsed.total.idleAll, 810)
  assert.equal(parsed.cores.length, 2)
  assert.equal(parsed.cores[0].name, 'cpu0')
  assert.equal(parsed.cores[1].total, 40 + 10 + 10 + 400 + 5 + 2 + 3)
})

test('parseMeminfo converts kB fields but leaves unitless counters alone', () => {
  const parsed = parseMeminfo(MEMINFO_FIXTURE)
  assert.equal(parsed.MemTotal, 1_976_820 * 1024)
  assert.equal(parsed.MemAvailable, 819_524 * 1024)
  assert.equal(parsed.HugePages_Total, 0)
})

test('parseNetDev reads both directions and skips the header rows', () => {
  const rows = parseNetDev(NET_FIXTURE)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].name, 'lo')
  assert.equal(rows[1].rxBytes, 5000)
  assert.equal(rows[1].txBytes, 9000)
  assert.equal(rows[1].rxErrs, 1)
  assert.equal(rows[1].txDrop, 4)
})

test('parseDiskstats shifts the device name to the third field', () => {
  const rows = parseDiskstats(DISKSTATS_FIXTURE)
  assert.equal(rows.length, 2)
  assert.equal(rows[1].name, 'vda')
  assert.equal(rows[1].sectorsRead, 2000)
  assert.equal(rows[1].sectorsWritten, 4000)
  assert.equal(rows[1].ioMs, 90)
})

test('parseMounts decodes octal escapes and keeps the type', () => {
  const rows = parseMounts('/dev/vda1 /mnt/my\\040disk ext4 rw 0 0\n')
  assert.equal(rows[0].mount, '/mnt/my disk')
  assert.equal(rows[0].type, 'ext4')
})

test('parseProcessStat survives spaces and parentheses in the command', () => {
  const line = '1234 (Web Content (tab)) S 1 1234 1234 0 -1 4194560 100 0 0 0 12 34 0 0 20 0 1 0 987654 1000 200'
    + ' 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0\n'
  const parsed = parseProcessStat(line)
  assert.equal(parsed.pid, 1234)
  assert.equal(parsed.comm, 'Web Content (tab)')
  assert.equal(parsed.state, 'S')
  assert.equal(parsed.ppid, 1)
  assert.equal(parsed.ticks, 46)
  assert.equal(parsed.starttime, '987654')
})

test('parseProcessStatus picks the uid, resident bytes and thread count', () => {
  const parsed = parseProcessStatus([
    'Name:\tnode',
    'State:\tS (sleeping)',
    'Uid:\t1000\t1000\t1000\t1000',
    'VmRSS:\t  20480 kB',
    'Threads:\t11',
    '',
  ].join('\n'))
  assert.equal(parsed.name, 'node')
  assert.equal(parsed.uid, 1000)
  assert.equal(parsed.rssBytes, 20_480 * 1024)
  assert.equal(parsed.threads, 11)
})

test('parsePasswd maps uids to names', () => {
  const users = parsePasswd('root:x:0:0:root:/root:/bin/bash\nubuntu:x:1000:1000::/home/ubuntu:/bin/bash\n')
  assert.equal(users.get(0), 'root')
  assert.equal(users.get(1000), 'ubuntu')
  assert.equal(users.get(2000), undefined)
})

test('selectFilesystems drops pseudo filesystems and snap loops', () => {
  const selected = selectFilesystems(parseMounts(MOUNTS_FIXTURE))
  assert.deepEqual(selected.map(row => row.mount), ['/', '/var/lib', '/var/lib/docker/overlay2/x'])
})

test('a real snapshot exposes every section and a second one becomes an interval', async () => {
  const monitor = createMonitor({ minIntervalMs: 0 })
  const first = await monitor.snapshot({ limit: 5 })
  assert.equal(first.supported, true, 'this test requires a readable /proc')
  assert.ok(first.host.cpuCount >= 1)
  assert.equal(first.cpu.cores.length, first.host.cpuCount)
  assert.ok(first.memory.totalBytes > 0)
  assert.ok(first.memory.usedBytes >= 0)
  assert.ok(Array.isArray(first.network.interfaces))
  assert.ok(Array.isArray(first.disks.filesystems))
  assert.ok(first.processes.list.length <= 5)
  assert.ok(first.processes.total > 0)
  assert.equal(first.cpu.baseline, 'boot')
  // No baseline yet: rate fields and process CPU shares are unknown, not zero.
  assert.equal(first.processes.list[0].cpuPercent, null)
  assert.equal(first.network.totalRxBytesPerSec, null)
  assert.equal(first.network.totalTxBytesPerSec, null)
  for (const iface of first.network.interfaces) assert.equal(iface.rxBytesPerSec, null)
  for (const device of first.disks.devices) assert.equal(device.readBytesPerSec, null)

  await new Promise(resolve => setTimeout(resolve, 25))
  const second = await monitor.snapshot({ limit: 5 })
  assert.equal(second.cpu.baseline, 'interval')
  assert.ok(second.sampledAt >= first.sampledAt)
  assert.ok(second.cpu.usagePercent >= 0 && second.cpu.usagePercent <= 100)
  assert.equal(typeof second.network.totalRxBytesPerSec, 'number')
  for (const row of second.processes.list) {
    assert.ok(row.cpuPercent === null || row.cpuPercent >= 0)
    assert.ok(row.memPercent >= 0)
    assert.ok(typeof row.command === 'string')
  }
})
