/**
 * Read-only Linux system sampling for the dsh-linux-top bundle.
 *
 * Every value comes from the Host's own `/proc`, `/sys` and filesystem
 * statistics. The module runs no subprocess, writes no file and sends nothing
 * anywhere. It keeps the previous counters in memory so CPU, process, network
 * and disk throughput become interval rates; the first sample falls back to
 * boot-time averages and reports `baseline: 'boot'`.
 *
 * Pure parsers are exported for tests; `createMonitor()` owns the sampling
 * state, the short cache and the concurrent-request coalescing.
 */

import { readdir, readFile, statfs } from 'node:fs/promises'
import { arch, cpus as osCpus, hostname, loadavg, release, uptime as osUptime } from 'node:os'

/** `/proc/diskstats` always reports 512-byte sectors. */
const DISK_SECTOR_BYTES = 512
/** Shortest gap between two real samples; several open panels share one read. */
export const MIN_INTERVAL_MS = 900
/** Hard ceiling on the process rows one sample keeps in memory. */
export const MAX_PROCESSES = 400
/** Mount points considered for the storage cards. */
const MAX_FILESYSTEMS = 6
/** Parallel `/proc/<pid>` readers, low enough to stay clear of descriptor limits. */
const PROCESS_READERS = 8

/**
 * Filesystem types that describe kernel state rather than storage. `overlay`
 * is deliberately absent: inside a container it is the root filesystem.
 */
const PSEUDO_FILESYSTEMS = new Set([
  'proc', 'sysfs', 'devtmpfs', 'devpts', 'tmpfs', 'cgroup', 'cgroup2', 'pstore',
  'securityfs', 'debugfs', 'tracefs', 'bpf', 'autofs', 'mqueue', 'hugetlbfs',
  'configfs', 'fusectl', 'binfmt_misc', 'rpc_pipefs', 'nsfs', 'ramfs',
  'squashfs', 'efivarfs', 'fuse.portal', 'selinuxfs', 'apparmorfs',
])

/** Block devices that never carry a user filesystem. */
const IGNORED_BLOCK_PREFIX = ['loop', 'ram', 'sr', 'fd', 'zram']

/**
 * Parse `/proc/stat` CPU aggregate and per-core rows.
 * @param {string} text - file contents.
 * @returns {{ total: object | null, cores: object[] }} counters in jiffies.
 */
export function parseCpuStat(text) {
  let total = null
  const cores = []
  for (const raw of text.split('\n')) {
    if (!raw.startsWith('cpu')) continue
    const fields = raw.trim().split(/\s+/)
    const name = fields[0]
    const values = fields.slice(1).map(Number)
    const [user = 0, nice = 0, system = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0] = values
    const entry = {
      name, user, nice, system, idle, iowait, irq, softirq, steal,
      idleAll: idle + iowait,
      total: user + nice + system + idle + iowait + irq + softirq + steal,
    }
    if (name === 'cpu') total = entry
    else cores.push(entry)
  }
  return { total, cores }
}

/**
 * Parse `/proc/meminfo` into byte counts.
 * @param {string} text - file contents.
 * @returns {Record<string, number>} values keyed by their `:` name.
 */
export function parseMeminfo(text) {
  const values = {}
  for (const raw of text.split('\n')) {
    const match = /^([A-Za-z0-9_()]+):\s+(\d+)(?:\s*(kB))?\s*$/.exec(raw.trim())
    if (match === null) continue
    values[match[1]] = Number(match[2]) * (match[3] === undefined ? 1 : 1024)
  }
  return values
}

/**
 * Parse `/proc/net/dev` interface rows.
 * @param {string} text - file contents.
 * @returns {object[]} one row per interface with byte and packet totals.
 */
export function parseNetDev(text) {
  const rows = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (line === '' || line.startsWith('Inter-') || line.startsWith('face')) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const name = line.slice(0, colon).trim()
    const fields = line.slice(colon + 1).trim().split(/\s+/).map(Number)
    if (fields.length < 16 || fields.some(value => !Number.isFinite(value))) continue
    rows.push({
      name,
      rxBytes: fields[0], rxPackets: fields[1], rxErrs: fields[2], rxDrop: fields[3],
      txBytes: fields[8], txPackets: fields[9], txErrs: fields[10], txDrop: fields[11],
    })
  }
  return rows
}

/**
 * Parse `/proc/mounts` (or `/proc/self/mounts`) rows.
 * @param {string} text - file contents.
 * @returns {{ device: string, mount: string, type: string }[]} mount rows.
 */
export function parseMounts(text) {
  const rows = []
  for (const raw of text.split('\n')) {
    const fields = raw.trim().split(/\s+/)
    if (fields.length < 3) continue
    rows.push({
      device: unescapeMount(fields[0]),
      mount: unescapeMount(fields[1]),
      type: fields[2],
    })
  }
  return rows
}

/**
 * Parse `/proc/diskstats` rows.
 * @param {string} text - file contents.
 * @returns {object[]} counters per block device.
 */
export function parseDiskstats(text) {
  const rows = []
  for (const raw of text.split('\n')) {
    const fields = raw.trim().split(/\s+/)
    if (fields.length < 14) continue
    rows.push({
      name: fields[2],
      reads: Number(fields[3]),
      sectorsRead: Number(fields[5]),
      writes: Number(fields[7]),
      sectorsWritten: Number(fields[9]),
      inFlight: Number(fields[11]),
      ioMs: Number(fields[12]),
    })
  }
  return rows
}

/**
 * Parse one `/proc/<pid>/stat` row. The command field may contain spaces and
 * parentheses, so the split runs from the last `)`.
 * @param {string} text - file contents.
 * @returns {object | null} pid, command, state and jiffy counters.
 */
export function parseProcessStat(text) {
  const line = text.trim()
  const open = line.indexOf('(')
  const close = line.lastIndexOf(')')
  if (open < 0 || close < open) return null
  const pid = Number(line.slice(0, open).trim())
  if (!Number.isInteger(pid) || pid <= 0) return null
  const fields = line.slice(close + 2).trim().split(/\s+/)
  // Fields after `comm`: 3 state, 4 ppid, … 14 utime, 15 stime, … 22 starttime.
  if (fields.length < 20) return null
  return {
    pid,
    comm: line.slice(open + 1, close),
    state: fields[0] ?? '?',
    ppid: Number(fields[1]),
    ticks: Number(fields[11]) + Number(fields[12]),
    starttime: fields[19],
  }
}

/**
 * Parse the few `/proc/<pid>/status` rows this plugin needs.
 * @param {string} text - file contents.
 * @returns {{ uid?: number, rssBytes?: number, threads?: number, name?: string }} summary.
 */
export function parseProcessStatus(text) {
  const summary = {}
  for (const raw of text.split('\n')) {
    const colon = raw.indexOf(':')
    if (colon < 0) continue
    const key = raw.slice(0, colon).trim()
    const value = raw.slice(colon + 1).trim()
    if (key === 'Name') summary.name = value
    else if (key === 'Uid') summary.uid = Number(value.split(/\s+/)[0])
    else if (key === 'VmRSS') summary.rssBytes = Number(value.split(/\s+/)[0]) * 1024
    else if (key === 'Threads') summary.threads = Number(value)
  }
  return summary
}

/**
 * Parse `/etc/passwd` into a uid → name table.
 * @param {string} text - file contents.
 * @returns {Map<number, string>} user names by uid.
 */
export function parsePasswd(text) {
  const users = new Map()
  for (const raw of text.split('\n')) {
    const fields = raw.split(':')
    if (fields.length < 4) continue
    const uid = Number(fields[2])
    if (Number.isInteger(uid) && fields[0] !== '') users.set(uid, fields[0])
  }
  return users
}

/**
 * Decode the octal escapes `/proc/mounts` uses for spaces and control bytes.
 * @param {string} value - raw field.
 * @returns {string} decoded field.
 */
function unescapeMount(value) {
  return value.replace(/\\([0-7]{3})/g, (_match, digits) => String.fromCharCode(Number.parseInt(digits, 8)))
}

/**
 * Convert `/proc/<pid>/cmdline` (NUL separated) into one display line.
 * @param {string | null} value - raw contents, if readable.
 * @returns {string} command line, empty when unavailable.
 */
function commandLineOf(value) {
  if (value === null) return ''
  const parts = value.split('\u0000').filter(part => part !== '')
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 160)
}

/**
 * Percentage of a part in a whole, guarded against a zero denominator.
 * @param {number} part - measured part.
 * @param {number} whole - measured whole.
 * @returns {number} percentage, 0 when the whole is unknown.
 */
function percentOf(part, whole) {
  return whole > 0 ? (part / whole) * 100 : 0
}

/**
 * Per-second rate from a counter delta.
 * @param {number} delta - counter difference.
 * @param {number} intervalMs - elapsed milliseconds.
 * @returns {number} units per second.
 */
function perSecond(delta, intervalMs) {
  return intervalMs > 0 ? (delta / intervalMs) * 1000 : 0
}

/**
 * Round to one decimal place, keeping payloads small and stable.
 * @param {number} value - raw number.
 * @returns {number} rounded number.
 */
function round1(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0
}

/**
 * One CPU view for a counter pair, or the boot average without a baseline.
 * @param {object} current - current counters.
 * @param {object | null} previous - previous counters, if any.
 * @returns {object} usage percentages and the baseline kind.
 */
function cpuView(current, previous) {
  const total = previous === null ? current.total : current.total - previous.total
  const idleAll = previous === null ? current.idleAll : current.idleAll - previous.idleAll
  if (total <= 0) {
    return { usagePercent: 0, userPercent: 0, systemPercent: 0, iowaitPercent: 0, idlePercent: 100, baseline: 'idle' }
  }
  const delta = field => (previous === null ? current[field] : current[field] - previous[field])
  const user = delta('user') + delta('nice')
  const system = delta('system')
  const iowait = delta('iowait')
  const idle = delta('idle')
  const irq = delta('irq') + delta('softirq')
  return {
    usagePercent: round1(percentOf(total - idleAll, total)),
    userPercent: round1(percentOf(user, total)),
    systemPercent: round1(percentOf(system + irq, total)),
    iowaitPercent: round1(percentOf(iowait, total)),
    idlePercent: round1(percentOf(idle, total)),
    baseline: previous === null ? 'boot' : 'interval',
  }
}

/**
 * Read a file as UTF-8 text, treating any failure as unavailable data.
 * @param {string} path - absolute path.
 * @returns {Promise<string | null>} contents or null.
 */
async function readText(path) {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

/**
 * List names of physical block devices under `/sys/block`.
 * @param {string} sysRoot - `/sys` root.
 * @returns {Promise<Set<string>>} device names.
 */
async function readPhysicalBlockDevices(sysRoot) {
  try {
    const names = await readdir(`${sysRoot}/block`)
    return new Set(names.filter(name => !IGNORED_BLOCK_PREFIX.some(prefix => name.startsWith(prefix))))
  } catch {
    return new Set()
  }
}

/**
 * Choose the mount points the storage card shows.
 * @param {{ device: string, mount: string, type: string }[]} mounts - parsed mount rows.
 * @returns {{ device: string, mount: string, type: string }[]} at most MAX_FILESYSTEMS rows.
 */
export function selectFilesystems(mounts) {
  const seen = new Set()
  const candidates = mounts.filter(row => {
    // The root filesystem is always worth showing, even when a container
    // provides it as tmpfs.
    if (row.mount !== '/' && PSEUDO_FILESYSTEMS.has(row.type)) return false
    if (row.device.startsWith('/dev/loop')) return false
    if (row.mount.startsWith('/snap/')) return false
    if (seen.has(row.mount)) return false
    seen.add(row.mount)
    return true
  })
  candidates.sort((left, right) => {
    if (left.mount === '/') return -1
    if (right.mount === '/') return 1
    return left.mount.length - right.mount.length
  })
  return candidates.slice(0, MAX_FILESYSTEMS)
}

/**
 * Create one sampling owner with a short cache and request coalescing.
 * @param {object} [options] - injection points for tests.
 * @param {string} [options.procRoot] - `/proc` root.
 * @param {string} [options.sysRoot] - `/sys` root.
 * @param {string} [options.passwdPath] - password database path.
 * @param {number} [options.minIntervalMs] - shortest real sampling interval.
 * @param {() => number} [options.now] - clock.
 * @returns {{ snapshot: (options?: { limit?: number, force?: boolean }) => Promise<object> }} monitor.
 */
export function createMonitor({
  procRoot = '/proc',
  sysRoot = '/sys',
  passwdPath = '/etc/passwd',
  minIntervalMs = MIN_INTERVAL_MS,
  now = Date.now,
} = {}) {
  let cached = null
  let cachedAt = 0
  let pending = null
  let previous = null
  let usersCache = { at: 0, users: new Map() }

  /**
   * Read the uid → name table, refreshed at most once a minute.
   * @returns {Promise<Map<number, string>>} user names.
   */
  async function users() {
    const at = now()
    if (at - usersCache.at < 60_000) return usersCache.users
    const text = await readText(passwdPath)
    const users = text === null ? new Map() : parsePasswd(text)
    usersCache = { at, users }
    return users
  }

  /**
   * Sample every `/proc/<pid>` row with bounded parallelism.
   * @param {number} at - sample start in milliseconds.
   * @param {number} cpuDelta - whole-machine jiffy delta, 0 without a baseline.
   * @param {number} cpuCount - logical CPU count.
   * @param {Map<number, string>} users - uid → name table.
   * @returns {Promise<{ total: number, running: number, list: object[], next: Map<number, object> }>} rows.
   */
  async function sampleProcesses(at, cpuDelta, cpuCount, users) {
    let names
    try {
      names = await readdir(procRoot)
    } catch {
      return { total: 0, running: 0, list: [], next: new Map() }
    }
    const pids = names.filter(name => /^\d+$/.test(name))
    const before = previous?.processes ?? new Map()
    const rows = []
    const next = new Map()
    let cursor = 0
    async function worker() {
      while (cursor < pids.length) {
        const pid = pids[cursor++]
        if (pid === undefined) return
        const base = `${procRoot}/${pid}`
        const [statText, statusText, cmdline] = await Promise.all([
          readText(`${base}/stat`),
          readText(`${base}/status`),
          readText(`${base}/cmdline`),
        ])
        const stat = statText === null ? null : parseProcessStat(statText)
        if (stat === null) continue
        const status = statusText === null ? {} : parseProcessStatus(statusText)
        const earlier = before.get(stat.pid)
        const sameProcess = earlier !== undefined && earlier.starttime === stat.starttime
        const ticks = sameProcess && cpuDelta > 0 ? Math.max(0, stat.ticks - earlier.ticks) : 0
        const cpuPercent = sameProcess && cpuDelta > 0 ? round1((ticks / cpuDelta) * 100) : null
        const rssBytes = status.rssBytes ?? 0
        const command = commandLineOf(cmdline) || `[${stat.comm}]`
        rows.push({
          pid: stat.pid,
          ppid: stat.ppid,
          user: status.uid === undefined ? '?' : users.get(status.uid) ?? String(status.uid),
          name: stat.comm.slice(0, 64),
          state: stat.state.slice(0, 1),
          cpuPercent,
          memPercent: 0,
          rssBytes,
          threads: status.threads ?? 0,
          command,
        })
        next.set(stat.pid, { ticks: stat.ticks, starttime: stat.starttime })
      }
    }
    const readers = Array.from({ length: PROCESS_READERS }, () => worker())
    await Promise.all(readers)
    // A process can disappear between the directory read and its own files; the
    // row list is authoritative for what this sample saw.
    return { total: rows.length, running: rows.filter(row => row.state === 'R').length, list: rows, next }
  }

  /**
   * Read and sample every source once, replacing the previous counters.
   * @returns {Promise<object>} full snapshot with at most MAX_PROCESSES rows.
   */
  async function sample() {
    const startedAt = now()
    const [statText, memText, netText, mountsText, diskstatsText, blockNames, usersTable] = await Promise.all([
      readText(`${procRoot}/stat`),
      readText(`${procRoot}/meminfo`),
      readText(`${procRoot}/net/dev`),
      readText(`${procRoot}/mounts`),
      readText(`${procRoot}/diskstats`),
      readPhysicalBlockDevices(sysRoot),
      users(),
    ])
    const warnings = []
    const cpuStat = statText === null ? null : parseCpuStat(statText)
    if (cpuStat === null || cpuStat.total === null) warnings.push('cpu-unavailable')

    const cpuCount = Math.max(1, osCpus().length)
    const previousCpu = previous?.cpu ?? null
    const coreBefore = new Map((previousCpu?.cores ?? []).map(core => [core.name, core]))
    const cpu = cpuStat === null || cpuStat.total === null
      ? null
      : {
          ...cpuView(cpuStat.total, previousCpu?.total ?? null),
          cores: cpuStat.cores.map(core => ({
            index: Number(core.name.slice(3)),
            name: core.name,
            ...cpuView(core, coreBefore.get(core.name) ?? null),
          })),
        }
    const cpuDelta = cpuStat !== null && previousCpu !== null && cpuStat.total !== null
      ? cpuStat.total.total - previousCpu.total.total
      : 0

    const memoryValues = memText === null ? null : parseMeminfo(memText)
    if (memoryValues === null) warnings.push('memory-unavailable')
    const totalBytes = memoryValues?.MemTotal ?? 0
    const availableBytes = memoryValues?.MemAvailable ?? memoryValues?.MemFree ?? 0
    const usedBytes = Math.max(0, totalBytes - availableBytes)
    const swapTotalBytes = memoryValues?.SwapTotal ?? 0
    const swapFreeBytes = memoryValues?.SwapFree ?? 0
    const memory = memoryValues === null
      ? null
      : {
          totalBytes,
          usedBytes,
          availableBytes,
          freeBytes: memoryValues.MemFree ?? 0,
          buffersBytes: memoryValues.Buffers ?? 0,
          cachedBytes: memoryValues.Cached ?? 0,
          usedPercent: round1(percentOf(usedBytes, totalBytes)),
          swapTotalBytes,
          swapUsedBytes: Math.max(0, swapTotalBytes - swapFreeBytes),
          swapUsedPercent: round1(percentOf(swapTotalBytes - swapFreeBytes, swapTotalBytes)),
        }

    const intervalMs = previous === null ? 0 : Math.max(1, startedAt - previous.at)
    const firstSample = previous === null
    const previousNetwork = new Map((previous?.network ?? []).map(row => [row.name, row]))
    const networkRows = netText === null ? [] : parseNetDev(netText)
    if (netText === null) warnings.push('network-unavailable')
    const interfaces = networkRows.map(row => {
      const earlier = previousNetwork.get(row.name)
      return {
        name: row.name,
        rxBytesPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond(row.rxBytes - earlier.rxBytes, intervalMs))),
        txBytesPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond(row.txBytes - earlier.txBytes, intervalMs))),
        rxPacketsPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond(row.rxPackets - earlier.rxPackets, intervalMs))),
        txPacketsPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond(row.txPackets - earlier.txPackets, intervalMs))),
        rxBytesTotal: row.rxBytes,
        txBytesTotal: row.txBytes,
        rxErrors: row.rxErrs,
        txErrors: row.txErrs,
        rxDropped: row.rxDrop,
        txDropped: row.txDrop,
      }
    })
    const network = netText === null
      ? null
      : {
          interfaces,
          totalRxBytesPerSec: firstSample
            ? null
            : round1(interfaces.reduce((sum, row) => sum + (row.name === 'lo' ? 0 : row.rxBytesPerSec ?? 0), 0)),
          totalTxBytesPerSec: firstSample
            ? null
            : round1(interfaces.reduce((sum, row) => sum + (row.name === 'lo' ? 0 : row.txBytesPerSec ?? 0), 0)),
        }

    const mountRows = mountsText === null ? [] : parseMounts(mountsText)
    if (mountsText === null) warnings.push('mounts-unavailable')
    const filesystems = await readFilesystems(selectFilesystems(mountRows))
    const previousDisks = new Map((previous?.disks ?? []).map(row => [row.name, row]))
    const diskstats = diskstatsText === null ? [] : parseDiskstats(diskstatsText)
    if (diskstatsText === null) warnings.push('diskstats-unavailable')
    const devices = diskstats
      .filter(row => blockNames.has(row.name))
      .map(row => {
        const earlier = previousDisks.get(row.name)
        return {
          name: row.name,
          readBytesPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond((row.sectorsRead - earlier.sectorsRead) * DISK_SECTOR_BYTES, intervalMs))),
          writeBytesPerSec: earlier === undefined ? null : Math.max(0, round1(perSecond((row.sectorsWritten - earlier.sectorsWritten) * DISK_SECTOR_BYTES, intervalMs))),
          readIops: earlier === undefined ? null : Math.max(0, round1(perSecond(row.reads - earlier.reads, intervalMs))),
          writeIops: earlier === undefined ? null : Math.max(0, round1(perSecond(row.writes - earlier.writes, intervalMs))),
          ioBusyPercent: earlier === undefined ? null : Math.min(100, round1(percentOf((row.ioMs - earlier.ioMs), intervalMs))),
        }
      })
    const disks = mountsText === null && diskstatsText === null
      ? null
      : { filesystems, devices }

    const processSample = await sampleProcesses(startedAt, cpuDelta, cpuCount, usersTable)
    const processes = {
      total: processSample.total,
      running: processSample.running,
      list: processSample.list
        .map(row => ({
          ...row,
          memPercent: round1(percentOf(row.rssBytes, totalBytes)),
        }))
        .sort((left, right) => (right.cpuPercent ?? -1) - (left.cpuPercent ?? -1)
          || right.memPercent - left.memPercent || left.pid - right.pid)
        .slice(0, MAX_PROCESSES),
    }

    const cpuInfo = osCpus()[0]
    const snapshot = {
      version: 1,
      supported: cpuStat !== null && cpuStat.total !== null,
      sampledAt: startedAt,
      sampleIntervalMs: intervalMs,
      host: {
        hostname: hostname(),
        platform: process.platform,
        release: release(),
        arch: arch(),
        uptimeSec: Math.round(osUptime()),
        bootAt: Math.max(0, startedAt - Math.round(osUptime() * 1000)),
        cpuCount,
        cpuModel: cpuInfo?.model ?? '',
        cpuSpeedMhz: cpuInfo?.speed ?? 0,
        loadavg: loadavg().map(value => round1(value)),
      },
      cpu,
      memory,
      network,
      disks,
      processes,
      warnings,
    }

    previous = {
      at: startedAt,
      cpu: cpuStat === null || cpuStat.total === null
        ? null
        : { total: cpuStat.total, cores: cpuStat.cores },
      network: networkRows,
      disks: diskstats.filter(row => blockNames.has(row.name)),
      processes: processSample.next,
    }
    return snapshot
  }

  /**
   * Stat each selected mount point; a failing mount is simply skipped.
   * @param {{ device: string, mount: string, type: string }[]} rows - selected mounts.
   * @returns {Promise<object[]>} capacity rows.
   */
  async function readFilesystems(rows) {
    const results = await Promise.all(rows.map(async row => {
      try {
        const stats = await statfs(row.mount, { bigint: true })
        const blockSize = Number(stats.bsize)
        const totalBytes = Number(stats.blocks) * blockSize
        if (!Number.isFinite(totalBytes) || totalBytes <= 0) return null
        const freeBytes = Number(stats.bfree) * blockSize
        const availBytes = Number(stats.bavail) * blockSize
        const usedBytes = Math.max(0, totalBytes - freeBytes)
        const denominator = usedBytes + availBytes
        return {
          device: row.device,
          mount: row.mount,
          type: row.type,
          totalBytes,
          usedBytes,
          availBytes,
          usedPercent: round1(percentOf(usedBytes, denominator)),
          inodesTotal: Number(stats.files),
          inodesFree: Number(stats.ffree),
        }
      } catch {
        return null
      }
    }))
    return results.filter(row => row !== null)
  }

  /**
   * Return the current snapshot, reusing the cache inside the sampling window.
   * @param {object} [options] - request options.
   * @param {number} [options.limit] - process rows to return.
   * @param {boolean} [options.force] - bypass the short cache.
   * @returns {Promise<object>} snapshot for the browser, with the rows trimmed.
   */
  async function snapshot({ limit = 60, force = false } = {}) {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(Number(limit)) || 60))
    const at = now()
    if (!force && cached !== null && at - cachedAt < minIntervalMs) {
      return trim(cached, safeLimit)
    }
    if (pending !== null) return trim(await pending, safeLimit)
    pending = sample()
      .then(full => {
        cached = full
        cachedAt = now()
        return full
      })
      .finally(() => { pending = null })
    return trim(await pending, safeLimit)
  }

  /**
   * Apply the request's process ceiling to a full snapshot.
   * @param {object} full - complete snapshot.
   * @param {number} limit - requested row count.
   * @returns {object} snapshot with a trimmed process list.
   */
  function trim(full, limit) {
    // The Host sends the busiest processes by CPU, plus the memory leaders, so
    // the browser can sort either column without asking for a second sample.
    const picked = new Map()
    for (const row of full.processes.list.slice(0, limit)) picked.set(row.pid, row)
    const byMemory = [...full.processes.list]
      .sort((left, right) => right.memPercent - left.memPercent
        || (right.cpuPercent ?? -1) - (left.cpuPercent ?? -1))
      .slice(0, Math.min(20, limit))
    for (const row of byMemory) picked.set(row.pid, row)
    const rows = [...picked.values()].sort((left, right) => {
      return (right.cpuPercent ?? -1) - (left.cpuPercent ?? -1)
        || right.memPercent - left.memPercent || left.pid - right.pid
    })
    return {
      ...full,
      processes: {
        total: full.processes.total,
        running: full.processes.running,
        limit,
        truncated: full.processes.total > rows.length,
        list: rows,
      },
    }
  }

  return { snapshot }
}
