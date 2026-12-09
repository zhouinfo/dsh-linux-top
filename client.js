/**
 * Browser half of the dsh-linux-top bundle.
 *
 * One shared polling store feeds three surfaces: the full page in the central
 * panel, the compact page in the right sidebar, and the session-header button
 * that opens it. The store samples only while a surface is mounted, keeps the
 * recent history for the sparklines, and pauses while the page is hidden.
 *
 * The bundle loads through DSH's module table: React comes from the `react`
 * baseline module, and no Harness client package is imported. Every visible
 * string goes through the client locale service.
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-linux-top',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { Fragment, useEffect, useMemo, useState, useSyncExternalStore } = React

    /** Client locale namespace owned by this bundle. */
    const NS = 'linuxTop'
    /** Main-panel key and sidebar entry id; the two must match. */
    const PANEL_ID = 'linux-top'
    /** Tab type identity; the right-panel body registers under the same key. */
    const TAB_ID = '@local/dsh-linux-top/monitor'
    /** Tab kind opened by `ctx.sidebarRight.openTab`. */
    const TAB_KIND = 'linuxTopMonitor'
    /** Same-origin route registered by the Host half. */
    const API_PATH = 'dsh-linux-top/snapshot'
    /** Process rows requested from the Host; sorting and filtering stay client-side. */
    const PROCESS_LIMIT = 60
    /** Sparkline history depth. */
    const HISTORY_LENGTH = 60
    /** Preference key in this origin's localStorage. */
    const PREFS_KEY = 'dsh-linux-top:prefs'
    /** Supported refresh intervals, in milliseconds. */
    const INTERVALS = [1000, 2000, 5000]
    /** Refresh-interval value when the saved one is absent or invalid. */
    const DEFAULT_INTERVAL = 2000
    /** Theme ids offered by the toolbar; `auto` inherits the DSH theme tokens. */
    const THEMES = ['auto', 'light', 'dark', 'midnight', 'warm', 'contrast']
    /** Theme used when no valid saved preference exists. */
    const DEFAULT_THEME = 'auto'
    /** Theme choices in toolbar order; each label goes through the locale service. */
    const THEME_OPTIONS = [
      { id: 'auto', label: t => t('themeAuto') },
      { id: 'light', label: t => t('themeLight') },
      { id: 'dark', label: t => t('themeDark') },
      { id: 'midnight', label: t => t('themeMidnight') },
      { id: 'warm', label: t => t('themeWarm') },
      { id: 'contrast', label: t => t('themeContrast') },
    ]

    const zh = {
      panel: '系统监控',
      'header.open': '打开系统监控',
      openFull: '打开完整页面',
      title: '系统监控',
      subtitle: 'Linux 主机实时资源使用情况',
      loading: '正在读取系统数据…',
      trendPending: '正在收集趋势数据…',
      waitingSample: '等待第二个采样…',
      refreshing: '刷新中…',
      retry: '重试',
      refreshNow: '立即刷新',
      pauseRefresh: '暂停自动刷新',
      pause: '暂停',
      resume: '继续',
      paused: '已暂停',
      theme: '主题',
      themeHint: '只改变系统监控页的配色，不影响 DSH 其他界面',
      themeAuto: '跟随界面',
      themeLight: '明亮',
      themeDark: '黑暗',
      themeMidnight: '午夜蓝',
      themeWarm: '暖沙',
      themeContrast: '高对比',
      interval: '刷新间隔',
      'interval.1000': '1 秒',
      'interval.2000': '2 秒',
      'interval.5000': '5 秒',
      updatedNow: '刚刚更新',
      updatedSeconds: '{n} 秒前更新',
      updatedMinutes: '{n} 分钟前更新',
      lastUpdated: '更新于 {time}',
      uptime: '运行时长',
      uptimeDays: '{days} 天 {hours} 小时',
      uptimeHours: '{hours} 小时 {minutes} 分',
      uptimeMinutes: '{minutes} 分',
      cpu: '处理器',
      cpuUsage: '总使用率',
      cpuTrend: 'CPU 使用率趋势',
      core: '核心 {n}',
      loadShort: '负载',
      loadHint: '1 分钟 / 5 分钟 / 15 分钟',
      cpuModel: '型号',
      splitUser: '用户',
      splitSystem: '系统',
      splitIowait: 'IO 等待',
      splitIdle: '空闲',
      memory: '内存',
      memoryUsage: '内存使用率',
      used: '已用',
      available: '可用',
      free: '空闲',
      buffers: '缓冲',
      cached: '缓存',
      swap: '交换空间',
      swapUsage: '交换使用率',
      swapDisabled: '未启用交换空间',
      network: '网络',
      networkRx: '下载',
      networkTx: '上传',
      networkTrend: '网络吞吐趋势',
      hideLoopback: '隐藏回环接口',
      noInterface: '没有发现网络接口',
      storage: '磁盘',
      diskRead: '读取',
      diskWrite: '写入',
      diskBusy: '繁忙',
      noFilesystem: '没有发现可统计的文件系统',
      processes: '进程',
      processFilter: '筛选进程',
      processFilterPlaceholder: '按名称、命令、用户或 PID 筛选',
      processRows: '显示行数',
      processSearchEmpty: '没有匹配的进程',
      processSearchEmptyScoped: '当前返回的进程中无匹配（Host 只返回占用最高的一批，共 {total} 个）',
      processEmpty: '没有可显示的进程',
      processHidden: '还有 {n} 条未显示，可提高显示行数或缩小筛选',
      processMore: 'Host 只返回 CPU 与内存占用最高的一批进程',
      processName: '名称',
      processTotal: '共 {total} 个进程',
      readOnlyBadge: '只读',
      pid: 'PID',
      user: '用户',
      cpuPercent: 'CPU%',
      memPercent: 'MEM%',
      processState: '状态',
      command: '命令',
      sortBy: '按{column}排序',
      'state.S': '睡眠',
      'state.R': '运行',
      'state.D': 'IO 等待',
      'state.Z': '僵尸',
      'state.T': '已停止',
      'state.I': '空闲',
      'state.X': '已结束',
      'state.W': '换页',
      'state.P': '暂停',
      footerSource: '数据来自 Host 的 /proc，只读采样',
      readOnly: '只读监控：不会结束进程，也不修改主机',
      processNote: '进程 CPU% 为占整机比例，合计约 100%',
      backToConversation: '返回会话',
      openFullHint: '打开完整页面（会收起右侧栏）',
      coresHidden: '仅显示前 {shown} 核 · 在完整页面查看全部',
      staleNote: '当前显示最后一次成功读取的数据（{time}）',
      warningCpu: '/proc/stat 不可用，CPU 数据缺失',
      warningMemory: '/proc/meminfo 不可用，内存数据缺失',
      warningNetwork: '/proc/net/dev 不可用，网络数据缺失',
      warningStorage: '磁盘信息暂时不可用',
      errorTitle: '无法读取系统数据',
      errorNetwork: '无法连接到 Host，请确认 DSH 服务仍在运行。',
      errorForbidden: '只有 owner 会话可以读取主机监控数据。',
      errorUnsupported: '无法读取 /proc/stat（需要 Linux，且 DSH 进程可读 /proc）。',
      errorHttp: 'Host 返回错误（HTTP {status}）。',
      errorUnknown: '读取系统数据时发生未知错误。',
    }

    const en = {
      panel: 'System monitor',
      'header.open': 'Open system monitor',
      openFull: 'Open full page',
      title: 'System monitor',
      subtitle: 'Live resource usage of the Linux host',
      loading: 'Reading system data…',
      trendPending: 'Collecting trend data…',
      waitingSample: 'Waiting for the second sample…',
      refreshing: 'Refreshing…',
      retry: 'Retry',
      refreshNow: 'Refresh now',
      pauseRefresh: 'Pause automatic refresh',
      pause: 'Pause',
      resume: 'Resume',
      paused: 'Paused',
      theme: 'Theme',
      themeHint: 'Changes the colors of this monitor page only; the rest of DSH is untouched',
      themeAuto: 'Match app',
      themeLight: 'Light',
      themeDark: 'Dark',
      themeMidnight: 'Midnight',
      themeWarm: 'Warm',
      themeContrast: 'High contrast',
      interval: 'Refresh interval',
      'interval.1000': '1 second',
      'interval.2000': '2 seconds',
      'interval.5000': '5 seconds',
      updatedNow: 'Updated just now',
      updatedSeconds: 'Updated {n}s ago',
      updatedMinutes: 'Updated {n}m ago',
      lastUpdated: 'Updated at {time}',
      uptime: 'Uptime',
      uptimeDays: '{days}d {hours}h',
      uptimeHours: '{hours}h {minutes}m',
      uptimeMinutes: '{minutes}m',
      cpu: 'CPU',
      cpuUsage: 'Total usage',
      cpuTrend: 'CPU usage trend',
      core: 'Core {n}',
      loadShort: 'Load',
      loadHint: '1 min / 5 min / 15 min',
      cpuModel: 'Model',
      splitUser: 'User',
      splitSystem: 'System',
      splitIowait: 'IO wait',
      splitIdle: 'Idle',
      memory: 'Memory',
      memoryUsage: 'Memory usage',
      used: 'Used',
      available: 'Available',
      free: 'Free',
      buffers: 'Buffers',
      cached: 'Cached',
      swap: 'Swap',
      swapUsage: 'Swap usage',
      swapDisabled: 'Swap is not enabled',
      network: 'Network',
      networkRx: 'Down',
      networkTx: 'Up',
      networkTrend: 'Network throughput trend',
      hideLoopback: 'Hide loopback interfaces',
      noInterface: 'No network interface found',
      storage: 'Storage',
      diskRead: 'Read',
      diskWrite: 'Write',
      diskBusy: 'Busy',
      noFilesystem: 'No measurable filesystem found',
      processes: 'Processes',
      processFilter: 'Filter processes',
      processFilterPlaceholder: 'Filter by name, command, user or PID',
      processRows: 'Rows',
      processSearchEmpty: 'No process matches the filter',
      processSearchEmptyScoped: 'No match among the processes the Host returned (it sends the busiest batch, {total} in total)',
      processEmpty: 'No process to show',
      processHidden: '{n} more rows are hidden; raise the row count or narrow the filter',
      processMore: 'The Host returns the busiest processes by CPU and memory',
      processName: 'Name',
      processTotal: '{total} processes',
      readOnlyBadge: 'Read-only',
      pid: 'PID',
      user: 'User',
      cpuPercent: 'CPU%',
      memPercent: 'MEM%',
      processState: 'State',
      command: 'Command',
      sortBy: 'Sort by {column}',
      'state.S': 'Sleeping',
      'state.R': 'Running',
      'state.D': 'IO wait',
      'state.Z': 'Zombie',
      'state.T': 'Stopped',
      'state.I': 'Idle',
      'state.X': 'Dead',
      'state.W': 'Paging',
      'state.P': 'Parked',
      footerSource: 'Sampled read-only from the Host /proc',
      readOnly: 'Read-only monitor: it never ends processes or changes the host',
      processNote: 'Process CPU% is a share of the whole machine, about 100% in total',
      backToConversation: 'Back to conversation',
      openFullHint: 'Open the full page (this closes the right sidebar)',
      coresHidden: 'Showing the first {shown} cores · open the full page for all',
      staleNote: 'Showing the last successful read ({time})',
      warningCpu: '/proc/stat is unavailable, so CPU data is missing',
      warningMemory: '/proc/meminfo is unavailable, so memory data is missing',
      warningNetwork: '/proc/net/dev is unavailable, so network data is missing',
      warningStorage: 'Storage information is unavailable right now',
      errorTitle: 'Cannot read system data',
      errorNetwork: 'Cannot reach the Host. Check that the DSH service is running.',
      errorForbidden: 'Only an owner session can read host monitoring data.',
      errorUnsupported: 'Cannot read /proc/stat (Linux is required and the DSH process must be able to read /proc).',
      errorHttp: 'The Host answered with an error (HTTP {status}).',
      errorUnknown: 'Reading system data failed for an unknown reason.',
    }

    /** Process state letters this plugin can name; anything else keeps its letter. */
    const STATE_KEYS = {
      S: 'state.S',
      R: 'state.R',
      D: 'state.D',
      Z: 'state.Z',
      T: 'state.T',
      I: 'state.I',
      X: 'state.X',
      W: 'state.W',
      P: 'state.P',
    }

    const BYTE_UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']

    /**
     * Format a byte count with binary units.
     * @param {number} bytes - raw byte count.
     * @param {number} [digits] - fraction digits above 1 KiB.
     * @returns {string} human-readable size.
     */
    function formatBytes(bytes, digits = 1) {
      if (!Number.isFinite(bytes) || bytes < 0) return '—'
      let value = bytes
      let unit = 0
      while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
        value /= 1024
        unit += 1
      }
      if (unit === 0) return `${Math.round(value)} ${BYTE_UNITS[0]}`
      return `${value.toFixed(digits)} ${BYTE_UNITS[unit]}`
    }

    /**
     * Format a throughput value.
     * @param {number} bytesPerSec - bytes per second.
     * @returns {string} human-readable rate.
     */
    function formatRate(bytesPerSec) {
      if (!Number.isFinite(bytesPerSec) || bytesPerSec < 0) return '—'
      return `${formatBytes(bytesPerSec)}/s`
    }

    /**
     * Format a percentage with one decimal place.
     * @param {number} value - percentage in 0–100 (or higher for one CPU-bound process).
     * @returns {string} percentage text.
     */
    function formatPercent(value) {
      if (!Number.isFinite(value)) return '—'
      return `${value.toFixed(1)}%`
    }

    /**
     * Format a duration in seconds with the two largest useful units.
     * @param {number} seconds - uptime in seconds.
     * @param {Function} t - namespace translate.
     * @returns {string} localized uptime.
     */
    function formatUptime(seconds, t) {
      if (!Number.isFinite(seconds) || seconds < 0) return '—'
      const days = Math.floor(seconds / 86400)
      const hours = Math.floor((seconds % 86400) / 3600)
      const minutes = Math.floor((seconds % 3600) / 60)
      if (days > 0) return t('uptimeDays', { days, hours })
      if (hours > 0) return t('uptimeHours', { hours, minutes })
      return t('uptimeMinutes', { minutes })
    }

    /**
     * Format the distance to the last successful update.
     * @param {number} updatedAt - local timestamp in milliseconds.
     * @param {number} now - current local timestamp.
     * @param {Function} t - namespace translate.
     * @returns {string} relative update label.
     */
    function formatUpdated(updatedAt, now, t) {
      if (!(updatedAt > 0)) return ''
      const seconds = Math.max(0, Math.round((now - updatedAt) / 1000))
      if (seconds < 3) return t('updatedNow')
      if (seconds < 90) return t('updatedSeconds', { n: seconds })
      return t('updatedMinutes', { n: Math.round(seconds / 60) })
    }

    /**
     * Format a wall-clock timestamp.
     * @param {number} timestamp - local timestamp in milliseconds.
     * @returns {string} time of day.
     */
    function formatClock(timestamp) {
      if (!(timestamp > 0)) return '—'
      try {
        return new Date(timestamp).toLocaleTimeString([], {
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
        })
      } catch {
        return '—'
      }
    }

    /**
     * Pick the fill tone for a usage percentage.
     * @param {number} value - percentage.
     * @returns {string} CSS modifier.
     */
    function toneFor(value) {
      if (value >= 90) return 'is-error'
      if (value >= 70) return 'is-warn'
      return ''
    }

    /**
     * Name one process state letter.
     * @param {string} state - single-letter state.
     * @param {Function} t - namespace translate.
     * @returns {string} localized state.
     */
    function stateLabel(state, t) {
      const key = STATE_KEYS[state]
      return key === undefined ? state : t(key)
    }

    /**
     * Pick the color modifier for one process state letter.
     * @param {string} state - single-letter process state.
     * @returns {string} badge modifier, or an empty string for neutral states.
     */
    function stateTone(state) {
      if (state === 'R') return 'is-run'
      if (state === 'D') return 'is-wait'
      if (state === 'Z' || state === 'X') return 'is-dead'
      if (state === 'T' || state === 'P') return 'is-stop'
      return ''
    }

    /**
     * Narrow the process list to the current filter and sort order.
     * @param {object[]} list - rows from the Host.
     * @param {string} query - free-text filter.
     * @param {string} sort - one of cpu, mem, pid, name.
     * @param {string} direction - `asc` or `desc`.
     * @param {number} rows - visible row ceiling.
     * @returns {{ visible: object[], matched: number }} visible rows and match count.
     */
    function selectProcesses(list, query, sort, direction, rows) {
      const needle = query.trim().toLowerCase()
      const filtered = needle === ''
        ? list
        : list.filter(row => {
            return row.name.toLowerCase().includes(needle)
              || row.command.toLowerCase().includes(needle)
              || row.user.toLowerCase().includes(needle)
              || String(row.pid).startsWith(needle)
          })
      const share = value => (Number.isFinite(value) ? value : -1)
      const sorted = [...filtered].sort((left, right) => {
        let primary
        if (sort === 'pid') primary = left.pid - right.pid
        else if (sort === 'name') primary = left.name.localeCompare(right.name)
        else if (sort === 'mem') primary = left.memPercent - right.memPercent || share(left.cpuPercent) - share(right.cpuPercent)
        else primary = share(left.cpuPercent) - share(right.cpuPercent) || left.memPercent - right.memPercent
        if (primary !== 0) return direction === 'asc' ? primary : -primary
        return left.pid - right.pid
      })
      return { visible: sorted.slice(0, rows), matched: filtered.length }
    }

    /**
     * Whether the Host reported one degraded section in this sample.
     * @param {object} data - latest snapshot.
     * @param {string} code - warning code.
     * @returns {boolean} whether the section is unavailable.
     */
    function hasWarning(data, code) {
      return Array.isArray(data?.warnings) && data.warnings.includes(code)
    }

    /**
     * Read saved display preferences; a corrupt or unavailable store is ignored.
     * @returns {{ intervalMs?: number, processRows?: number, hideLoopback?: boolean, theme?: string }} saved values.
     */
    function readPrefs() {
      try {
        const raw = window.localStorage.getItem(PREFS_KEY)
        if (raw === null) return {}
        const parsed = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null) return {}
        return {
          intervalMs: INTERVALS.includes(parsed.intervalMs) ? parsed.intervalMs : undefined,
          processRows: [10, 20, 50].includes(parsed.processRows) ? parsed.processRows : undefined,
          hideLoopback: typeof parsed.hideLoopback === 'boolean' ? parsed.hideLoopback : undefined,
          theme: THEMES.includes(parsed.theme) ? parsed.theme : undefined,
        }
      } catch {
        return {}
      }
    }

    /**
     * Persist display preferences, ignoring quota or privacy failures.
     * @param {object} prefs - display values.
     * @returns {void}
     */
    function savePrefs(prefs) {
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
      } catch {
        // A blocked localStorage only loses preferences.
      }
    }

    /**
     * Resolve the snapshot URL against the page base, so a sub-path mount keeps
     * the same prefix the document was served from.
     * @param {string} path - route path without a leading slash.
     * @returns {string} absolute URL for this page.
     */
    function resolveApiUrl(path) {
      try {
        return new URL(path, document.baseURI).href
      } catch {
        return `/${path}`
      }
    }

    // ------------------------------------------------------------ shared store

    /**
     * Build the shared polling store.
     * @returns {object} store face consumed by every surface.
     */
    function createMonitorStore() {
      const prefs = readPrefs()
      const listeners = new Set()
      let state = {
        status: 'idle',
        data: null,
        error: null,
        updatedAt: 0,
        paused: false,
        refreshing: false,
        intervalMs: prefs.intervalMs ?? DEFAULT_INTERVAL,
        processRows: prefs.processRows ?? 20,
        hideLoopback: prefs.hideLoopback ?? true,
        theme: prefs.theme ?? DEFAULT_THEME,
        history: { cpu: [], rx: [], tx: [] },
      }
      let retained = 0
      let timer = null
      let inFlight = null
      let pendingRefresh = false
      let failures = 0
      let disposed = false

      function getSnapshot() {
        return state
      }

      function subscribe(listener) {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      }

      function commit(patch) {
        state = { ...state, ...patch }
        for (const listener of listeners) {
          try {
            listener()
          } catch {
            // One failing surface must not starve the others.
          }
        }
      }

      function persist() {
        savePrefs({
          intervalMs: state.intervalMs,
          processRows: state.processRows,
          hideLoopback: state.hideLoopback,
          theme: state.theme,
        })
      }

      function clearTimer() {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }

      function canPoll() {
        return !disposed && retained > 0 && !state.paused && document.visibilityState !== 'hidden'
      }

      function schedule(delay) {
        clearTimer()
        if (!canPoll()) return
        // A refused session cannot heal by polling; only an explicit refresh
        // asks the Host again.
        if (state.error?.kind === 'forbidden') return
        const base = delay === undefined ? state.intervalMs : delay
        const wait = failures > 0
          ? Math.min(30_000, Math.max(base, state.intervalMs) * 2 ** Math.min(failures, 4))
          : base
        timer = setTimeout(() => {
          timer = null
          void tick({ force: false, manual: false })
        }, wait)
      }

      /**
       * Append one finite sample to a bounded history array.
       * @param {number[]} history - previous points.
       * @param {number | undefined} value - new point.
       * @returns {number[]} next points.
       */
      function appendHistory(history, value) {
        if (!Number.isFinite(value)) return history
        const start = history.length >= HISTORY_LENGTH ? history.length - HISTORY_LENGTH + 1 : 0
        const next = history.slice(start)
        next.push(value)
        return next
      }

      /**
       * Fetch one snapshot and fold it into the store.
       * @param {object} options - request options.
       * @param {boolean} options.force - ask the Host to skip its short cache.
       * @param {boolean} options.manual - allow a request while paused.
       * @returns {Promise<void>} resolution after the state update.
       */
      async function tick({ force, manual }) {
        if (disposed) return
        if (inFlight !== null) {
          if (manual) pendingRefresh = true
          return
        }
        if (state.paused && !manual) return
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 10_000)
        commit({ refreshing: true })
        inFlight = (async () => {
          if (state.data === null && state.status !== 'loading') commit({ status: 'loading' })
          try {
            const suffix = `?limit=${PROCESS_LIMIT}${force ? '&force=1' : ''}`
            const response = await fetch(`${resolveApiUrl(API_PATH)}${suffix}`, {
              method: 'GET',
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
              signal: controller.signal,
            })
            if (response.status === 401 || response.status === 403) {
              failures += 1
              commit({ status: 'error', error: { kind: 'forbidden' } })
              return
            }
            if (!response.ok) {
              failures += 1
              commit({ status: 'error', error: { kind: 'http', status: response.status } })
              return
            }
            const data = await response.json()
            if (data === null || typeof data !== 'object') {
              failures += 1
              commit({ status: 'error', error: { kind: 'unknown' } })
              return
            }
            if (data.supported === false) {
              failures += 1
              commit({ status: 'error', error: { kind: 'unsupported' }, data: null })
              return
            }
            failures = 0
            commit({
              status: 'ready',
              data,
              error: null,
              updatedAt: Date.now(),
              history: {
                cpu: appendHistory(state.history.cpu, data.cpu?.usagePercent),
                rx: appendHistory(state.history.rx, data.network?.totalRxBytesPerSec),
                tx: appendHistory(state.history.tx, data.network?.totalTxBytesPerSec),
              },
            })
          } catch (error) {
            const aborted = error !== null && typeof error === 'object' && error.name === 'AbortError'
            failures += 1
            commit({ status: 'error', error: { kind: aborted ? 'timeout' : 'network' } })
          } finally {
            clearTimeout(timeout)
            inFlight = null
            commit({ refreshing: false })
            if (pendingRefresh && !disposed) {
              pendingRefresh = false
              void tick({ force: true, manual: true })
            } else {
              schedule()
            }
          }
        })()
        await inFlight
      }

      function retain() {
        retained += 1
        if (retained === 1) {
          if (state.status === 'idle') commit({ status: 'loading' })
          schedule(0)
        }
        return () => {
          retained = Math.max(0, retained - 1)
          if (retained === 0) clearTimer()
        }
      }

      function refresh() {
        clearTimer()
        void tick({ force: true, manual: true })
      }

      function setIntervalMs(intervalMs) {
        commit({ intervalMs: INTERVALS.includes(intervalMs) ? intervalMs : DEFAULT_INTERVAL })
        persist()
        schedule(0)
      }

      function setPaused(paused) {
        commit({ paused })
        if (paused) clearTimer()
        else schedule(0)
      }

      function setProcessRows(processRows) {
        commit({ processRows })
        persist()
      }

      function setHideLoopback(hideLoopback) {
        commit({ hideLoopback })
        persist()
      }

      /**
       * Select one of the page palettes; an unknown id falls back to auto.
       * @param {string} theme - theme id.
       * @returns {void}
       */
      function setTheme(theme) {
        commit({ theme: THEMES.includes(theme) ? theme : DEFAULT_THEME })
        persist()
      }

      function onVisibility() {
        if (document.visibilityState === 'hidden') clearTimer()
        else schedule(0)
      }

      document.addEventListener('visibilitychange', onVisibility)

      function dispose() {
        disposed = true
        clearTimer()
        document.removeEventListener('visibilitychange', onVisibility)
        listeners.clear()
      }

      return {
        getSnapshot,
        subscribe,
        retain,
        refresh,
        setIntervalMs,
        setPaused,
        setProcessRows,
        setHideLoopback,
        setTheme,
        dispose,
        isDisposed: () => disposed,
      }
    }

    /**
     * The live store for every surface. Created in `apply`, and recreated when
     * the loader reuses this module after a disable/enable cycle, because a
     * disposed store can never poll again.
     * @type {object | null}
     */
    let monitorStore = null

    // ---------------------------------------------------------------- styles

    const STYLE_TEXT = `
/* ================================================================ palette
   Every color below is a --dlt-* token. The base rule (auto) inherits the
   DSH theme tokens, so the default look follows the host light/dark theme;
   each dlt-theme-* block re-skins only this page. */
.dlt-page{
  /* A host-neutral canvas tint keeps white cards readable on a white page,
     and a slightly darker page on a dark one; both directions use one color. */
  --dlt-bg:color-mix(in srgb,var(--dsw-alias-bg-base) 94%,var(--dsw-static-neutral-1000) 6%);
  --dlt-glow:none;
  --dlt-surface:var(--dsw-alias-bg-layer-1);
  --dlt-surface-2:var(--dsw-alias-bg-layer-2);
  --dlt-surface-glass:var(--dsw-alias-bg-layer-1);
  --dlt-border:var(--dsw-alias-border-l3,rgba(128,128,128,.3));
  --dlt-border-strong:var(--dsw-alias-border-l4,rgba(128,128,128,.42));
  --dlt-border-w:1px;
  --dlt-text:var(--dsw-alias-label-primary);
  --dlt-text-dim:var(--dsw-alias-label-secondary);
  --dlt-text-faint:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));
  --dlt-accent:var(--dsw-alias-state-business-primary,#4176e6);
  --dlt-violet:var(--dsw-alias-state-done-primary,#7c3aed);
  /* Host state colors are tuned for filled shapes, not 12px text: mixing each
     with the host text color darkens it on light and brightens it on dark, so
     the same tokens stay readable in both host themes. */
  --dlt-teal:color-mix(in srgb,var(--dsw-alias-state-success-primary) 62%,var(--dsw-alias-label-primary));
  --dlt-amber:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-label-primary));
  --dlt-success:color-mix(in srgb,var(--dsw-alias-state-success-primary) 62%,var(--dsw-alias-label-primary));
  --dlt-warn:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-label-primary));
  --dlt-error:color-mix(in srgb,var(--dsw-alias-state-error-primary) 62%,var(--dsw-alias-label-primary));
  --dlt-track:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);
  --dlt-state-bg:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);
  --dlt-row-hover:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);
  --dlt-shadow:0 1px 2px var(--dsw-alias-bg-mask-2,rgba(0,0,0,.12)),0 16px 32px -24px var(--dsw-alias-bg-mask-3,rgba(0,0,0,.4));
  --dlt-shadow-hover:0 2px 4px var(--dsw-alias-bg-mask-2,rgba(0,0,0,.12)),0 22px 40px -24px var(--dsw-alias-bg-mask-3,rgba(0,0,0,.45));
  --dlt-focus:var(--dsw-alias-state-business-primary,#4176e6);
  position:relative;display:flex;flex-direction:column;height:100%;min-height:0;overflow:auto;
  background-color:var(--dlt-bg);background-image:var(--dlt-glow);color:var(--dlt-text);
  font-size:13px;line-height:1.5;scrollbar-color:var(--dlt-border-strong) transparent;
}
.dlt-page::-webkit-scrollbar{width:9px;height:9px}
.dlt-page::-webkit-scrollbar-thumb{background:var(--dlt-border-strong);background-clip:padding-box;border:2px solid transparent;border-radius:999px}
.dlt-page::-webkit-scrollbar-track{background:transparent}
.dlt-page.dlt-theme-light{
  color-scheme:light;
  --dlt-bg:#eef1f6;
  --dlt-glow:radial-gradient(880px 420px at 88% -10%,rgba(37,99,235,.10),rgba(37,99,235,0) 70%);
  --dlt-surface:#ffffff;
  --dlt-surface-2:#f4f6fa;
  --dlt-surface-glass:rgba(255,255,255,.86);
  --dlt-border:#e3e8f0;
  --dlt-border-strong:#cbd5e1;
  --dlt-text:#111827;
  --dlt-text-dim:#4b5563;
  --dlt-text-faint:#616d7e;
  --dlt-accent:#2563eb;
  --dlt-violet:#7c3aed;
  --dlt-teal:#0f766e;
  --dlt-amber:#b45309;
  --dlt-success:#15803d;
  --dlt-warn:#b45309;
  --dlt-error:#dc2626;
  --dlt-track:#e7ecf3;
  --dlt-state-bg:#eef2f8;
  --dlt-row-hover:#f5f8fc;
  --dlt-shadow:0 1px 2px rgba(15,23,42,.04),0 12px 28px -20px rgba(15,23,42,.25);
  --dlt-shadow-hover:0 2px 4px rgba(15,23,42,.05),0 18px 38px -22px rgba(15,23,42,.3);
  --dlt-focus:#2563eb;
}
.dlt-page.dlt-theme-dark{
  color-scheme:dark;
  --dlt-bg:#0f1216;
  --dlt-glow:radial-gradient(900px 460px at 90% -10%,rgba(96,165,250,.12),rgba(96,165,250,0) 70%);
  --dlt-surface:#161b22;
  --dlt-surface-2:#1d2430;
  --dlt-surface-glass:rgba(22,27,34,.86);
  --dlt-border:#263040;
  --dlt-border-strong:#364355;
  --dlt-text:#e6edf6;
  --dlt-text-dim:#9aa8ba;
  --dlt-text-faint:#8391a3;
  --dlt-accent:#60a5fa;
  --dlt-violet:#a78bfa;
  --dlt-teal:#2dd4bf;
  --dlt-amber:#fbbf24;
  --dlt-success:#34d399;
  --dlt-warn:#fbbf24;
  --dlt-error:#f87171;
  --dlt-track:#232c38;
  --dlt-state-bg:#222c3a;
  --dlt-row-hover:#1b2430;
  --dlt-shadow:inset 0 1px 0 rgba(255,255,255,.03),0 14px 32px -22px rgba(0,0,0,.9);
  --dlt-shadow-hover:inset 0 1px 0 rgba(255,255,255,.04),0 20px 40px -24px rgba(0,0,0,.95);
  --dlt-focus:#60a5fa;
}
.dlt-page.dlt-theme-midnight{
  color-scheme:dark;
  --dlt-bg:#070d1a;
  --dlt-glow:radial-gradient(900px 460px at 88% -10%,rgba(56,189,248,.16),rgba(56,189,248,0) 70%);
  --dlt-surface:#0e1729;
  --dlt-surface-2:#142338;
  --dlt-surface-glass:rgba(14,23,41,.86);
  --dlt-border:#1c2c46;
  --dlt-border-strong:#2c4160;
  --dlt-text:#e3ecff;
  --dlt-text-dim:#9aaccb;
  --dlt-text-faint:#7f93b3;
  --dlt-accent:#38bdf8;
  --dlt-violet:#a78bfa;
  --dlt-teal:#22d3ee;
  --dlt-amber:#fbbf24;
  --dlt-success:#34d399;
  --dlt-warn:#fbbf24;
  --dlt-error:#fb7185;
  --dlt-track:#1a2a43;
  --dlt-state-bg:#17273f;
  --dlt-row-hover:#122036;
  --dlt-shadow:inset 0 1px 0 rgba(120,190,255,.04),0 16px 36px -22px rgba(0,0,0,.95);
  --dlt-shadow-hover:inset 0 1px 0 rgba(120,190,255,.05),0 22px 44px -24px rgba(0,0,0,1);
  --dlt-focus:#38bdf8;
}
.dlt-page.dlt-theme-warm{
  color-scheme:light;
  --dlt-bg:#f3eee4;
  --dlt-glow:radial-gradient(880px 420px at 90% -10%,rgba(180,83,9,.10),rgba(180,83,9,0) 70%);
  --dlt-surface:#fdfaf3;
  --dlt-surface-2:#f4ecdd;
  --dlt-surface-glass:rgba(253,250,243,.88);
  --dlt-border:#e6dccb;
  --dlt-border-strong:#d6c6ad;
  --dlt-text:#2b2419;
  --dlt-text-dim:#6b5f4c;
  --dlt-text-faint:#76684f;
  --dlt-accent:#0f766e;
  --dlt-violet:#7e22ce;
  --dlt-teal:#0f766e;
  --dlt-amber:#b45309;
  --dlt-success:#15803d;
  --dlt-warn:#b45309;
  --dlt-error:#b91c1c;
  --dlt-track:#ece3d3;
  --dlt-state-bg:#f0e7d7;
  --dlt-row-hover:#f8f2e7;
  --dlt-shadow:0 1px 2px rgba(80,60,30,.05),0 12px 28px -20px rgba(80,60,30,.3);
  --dlt-shadow-hover:0 2px 4px rgba(80,60,30,.06),0 18px 38px -22px rgba(80,60,30,.34);
  --dlt-focus:#0f766e;
}
.dlt-page.dlt-theme-contrast{
  color-scheme:light;
  --dlt-bg:#ffffff;
  --dlt-glow:none;
  --dlt-surface:#ffffff;
  --dlt-surface-2:#ffffff;
  --dlt-surface-glass:#ffffff;
  --dlt-border:#000000;
  --dlt-border-strong:#000000;
  --dlt-border-w:2px;
  --dlt-text:#000000;
  --dlt-text-dim:#1a1a1a;
  --dlt-text-faint:#333333;
  --dlt-accent:#0033cc;
  --dlt-violet:#5b21b6;
  --dlt-teal:#005f5a;
  --dlt-amber:#7a3e00;
  --dlt-success:#006400;
  --dlt-warn:#7a3e00;
  --dlt-error:#b00020;
  --dlt-track:#d4d4d4;
  --dlt-state-bg:#efefef;
  --dlt-row-hover:#f2f2f2;
  --dlt-shadow:none;
  --dlt-shadow-hover:none;
  --dlt-focus:#0033cc;
}

/* ================================================================ layout */
.dlt-page,.dlt-page *{box-sizing:border-box}
.dlt-page-inner{box-sizing:border-box;width:100%;max-width:1180px;margin:0 auto;padding:24px clamp(16px,3.4vw,36px) 36px;display:flex;flex-direction:column;gap:16px;min-width:0}
.dlt-header{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 20px}
.dlt-title{margin:0;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.01em;color:var(--dlt-text)}
.dlt-sub{margin:4px 0 0;font-size:12.5px;color:var(--dlt-text-dim);overflow-wrap:anywhere}
.dlt-header-actions{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:flex-end}
.dlt-compact-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center}

/* ================================================================ controls */
.dlt-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;color:var(--dlt-text-dim);font-size:12px}
.dlt-toolbar label{display:inline-flex;align-items:center;gap:6px}
.dlt-field{position:relative;display:inline-flex;align-items:center;gap:6px}
.dlt-field::after{content:'▾';position:absolute;right:9px;top:50%;transform:translateY(-50%);color:var(--dlt-text-faint);font-size:10px;line-height:1;pointer-events:none}
.dlt-select{appearance:none;-webkit-appearance:none;border:var(--dlt-border-w) solid var(--dlt-border);background:var(--dlt-surface);color:var(--dlt-text);border-radius:8px;padding:5px 26px 5px 9px;font:inherit;font-size:12px;cursor:pointer;min-height:28px;transition:border-color .15s ease,background-color .2s ease}
.dlt-select:hover{border-color:var(--dlt-border-strong)}
.dlt-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:var(--dlt-border-w) solid var(--dlt-border);background:var(--dlt-surface);color:var(--dlt-text);border-radius:8px;padding:5px 11px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;min-height:28px;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
.dlt-button:hover{background:var(--dlt-surface-2);border-color:var(--dlt-border-strong)}
.dlt-button[data-paused="true"]{border-color:var(--dlt-accent);color:var(--dlt-accent);background:color-mix(in srgb,var(--dlt-accent) 9%,transparent)}
.dlt-button[aria-busy="true"]{color:var(--dlt-text-dim)}
.dlt-swap{display:inline-grid;grid-template-areas:'swap';place-items:center}
.dlt-swap>span{grid-area:swap}
.dlt-swap>span[aria-hidden="true"]{visibility:hidden}
.dlt-updated{flex:none;inline-size:9em;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dlt-theme-dot{width:10px;height:10px;flex:none;border-radius:50%;background:var(--dlt-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--dlt-accent) 15%,transparent)}
.dlt-button:focus-visible,.dlt-select:focus-visible,.dlt-header-button:focus-visible,.dlt-sort:focus-visible,.dlt-search:focus-visible,.dlt-toolbar input:focus-visible{outline:2px solid var(--dlt-focus,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dlt-sort:focus-visible{outline-offset:-2px}
.dlt-search{flex:1 1 220px;min-width:130px;border:var(--dlt-border-w) solid var(--dlt-border);background:var(--dlt-surface);color:var(--dlt-text);border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;min-height:30px;transition:border-color .15s ease}
.dlt-search:hover{border-color:var(--dlt-border-strong)}
.dlt-search::placeholder{color:var(--dlt-text-faint)}
.dlt-page input[type="checkbox"]{accent-color:var(--dlt-accent);width:14px;height:14px;cursor:pointer}

/* ================================================================ banner */
.dlt-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border:var(--dlt-border-w) solid var(--dlt-border);border-color:color-mix(in srgb,var(--dlt-error) 42%,var(--dlt-border));border-radius:10px;background:var(--dlt-surface);background-color:color-mix(in srgb,var(--dlt-error) 7%,var(--dlt-surface));padding:12px 14px;box-shadow:var(--dlt-shadow)}
.dlt-banner.is-warn{border-color:color-mix(in srgb,var(--dlt-warn) 42%,var(--dlt-border));background-color:color-mix(in srgb,var(--dlt-warn) 8%,var(--dlt-surface))}
.dlt-banner-title{font-weight:600;font-size:13px;margin:0 0 2px;color:var(--dlt-text)}
.dlt-banner-text{margin:0;color:var(--dlt-text-dim);font-size:12px;overflow-wrap:anywhere}

/* ================================================================ cards */
.dlt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:16px;align-items:stretch}
.dlt-card{--dlt-card-accent:var(--dlt-accent);position:relative;display:flex;flex-direction:column;gap:12px;min-width:0;background:var(--dlt-surface);border:var(--dlt-border-w) solid var(--dlt-border);border-radius:var(--dsw-radius-md,12px);padding:16px 18px;box-shadow:var(--dlt-shadow);transition:border-color .18s ease,box-shadow .18s ease}
.dlt-card.is-memory{--dlt-card-accent:var(--dlt-violet)}
.dlt-card.is-network{--dlt-card-accent:var(--dlt-teal)}
.dlt-card.is-storage{--dlt-card-accent:var(--dlt-amber)}
.dlt-card.is-process{--dlt-card-accent:var(--dlt-text-faint)}
@media (hover:hover){.dlt-card:hover{border-color:var(--dlt-border-strong);box-shadow:var(--dlt-shadow-hover)}}
.dlt-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;flex-wrap:wrap}
.dlt-card-title{margin:0;display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--dlt-text)}
.dlt-card-title::before{content:'';width:7px;height:7px;flex:none;border-radius:2px;background:var(--dlt-card-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--dlt-card-accent) 15%,transparent)}
.dlt-theme-contrast .dlt-card-title::before{border-radius:0;box-shadow:none}
.dlt-card-aside{color:var(--dlt-text-dim);font-size:12px;font-variant-numeric:tabular-nums}
.dlt-hero{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.dlt-hero-value{font-size:30px;line-height:1.05;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--dlt-text)}
.dlt-hero-label{color:var(--dlt-text-dim);font-size:12px}
.dlt-kv{display:flex;flex-wrap:wrap;gap:4px 16px;color:var(--dlt-text-dim);font-size:12px;font-variant-numeric:tabular-nums}
.dlt-kv b{color:var(--dlt-text);font-weight:500}
.dlt-meter{position:relative;height:8px;border-radius:999px;background:var(--dlt-track);overflow:hidden}
.dlt-meter-fill{height:100%;border-radius:inherit;background:var(--dlt-card-accent);background-image:linear-gradient(90deg,color-mix(in srgb,var(--dlt-card-accent) 55%,transparent),var(--dlt-card-accent));transition:width .3s ease}
.dlt-meter-fill.is-warn{background:var(--dlt-warn);background-image:linear-gradient(90deg,color-mix(in srgb,var(--dlt-warn) 55%,transparent),var(--dlt-warn))}
.dlt-meter-fill.is-error{background:var(--dlt-error);background-image:linear-gradient(90deg,color-mix(in srgb,var(--dlt-error) 55%,transparent),var(--dlt-error))}
.dlt-theme-contrast .dlt-meter{height:10px;border:var(--dlt-border-w) solid var(--dlt-border)}
.dlt-spark{display:block;width:100%;height:64px;overflow:visible}
.dlt-spark-line{fill:none;stroke:var(--dlt-card-accent);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.dlt-spark-line.is-second{stroke:var(--dlt-amber)}
.dlt-spark-glow{fill:none;stroke:var(--dlt-card-accent);stroke-width:6;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;opacity:.14}
.dlt-spark-glow.is-second{stroke:var(--dlt-amber);opacity:.12}
.dlt-spark-area{fill:var(--dlt-card-accent);opacity:.12;stroke:none}
.dlt-spark-area.is-second{fill:var(--dlt-amber);opacity:.10}
.dlt-theme-contrast .dlt-spark-line{stroke-width:2.25}
.dlt-theme-contrast .dlt-spark-glow{display:none}
.dlt-spark-empty{height:64px;display:flex;align-items:center;color:var(--dlt-text-faint);font-size:12px}
.dlt-core-list{display:flex;flex-direction:column;gap:5px;max-height:184px;overflow:auto}
.dlt-core{display:grid;grid-template-columns:64px minmax(0,1fr) 56px;align-items:center;gap:8px;font-size:12px;color:var(--dlt-text-dim);font-variant-numeric:tabular-nums}
.dlt-core b{color:var(--dlt-text);font-weight:500;text-align:right}
.dlt-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--dlt-text-dim);min-width:0}
.dlt-row b{color:var(--dlt-text);font-weight:500}
.dlt-rows{display:flex;flex-direction:column;gap:8px;min-width:0}
.dlt-fs{display:flex;flex-direction:column;gap:4px;min-width:0}
.dlt-fs-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px;min-width:0}
.dlt-fs-mount{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlt-fs-meta{color:var(--dlt-text-dim);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:12px}
.dlt-interface{display:grid;grid-template-columns:minmax(40px,auto) minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:baseline;font-size:12px;font-variant-numeric:tabular-nums;min-width:0}
.dlt-interface-name{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dlt-interface>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dlt-rx{color:var(--dlt-card-accent,var(--dlt-accent))}
.dlt-tx{color:var(--dlt-amber)}
.dlt-empty{margin:0;padding:2px 0;color:var(--dlt-text-dim);font-size:12px}
.dlt-hint{margin:0;color:var(--dlt-text-dim);font-size:12px}
.dlt-warning{margin:0;color:var(--dlt-warn);font-size:12px}
.dlt-badge{display:inline-flex;align-items:center;border:0;border-radius:999px;padding:1px 7px;background:var(--dlt-state-bg);background:color-mix(in srgb,var(--dlt-accent) 12%,transparent);color:var(--dlt-accent);font-size:10px;font-weight:600;letter-spacing:.02em;white-space:nowrap}
.dlt-badge.is-warn{background:color-mix(in srgb,var(--dlt-warn) 14%,transparent);color:var(--dlt-warn)}
.dlt-legend{display:flex;gap:12px;color:var(--dlt-text-dim);font-size:11px;font-variant-numeric:tabular-nums}
.dlt-loading{display:flex;align-items:center;justify-content:center;gap:9px;padding:48px 16px;color:var(--dlt-text-dim);font-size:13px}
.dlt-loading::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--dlt-accent);animation:dlt-pulse 1.4s ease-in-out infinite}
@keyframes dlt-pulse{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1)}}

/* ================================================================ processes */
.dlt-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.dlt-count{color:var(--dlt-text-faint);font-size:12px;font-variant-numeric:tabular-nums;margin-left:auto}
.dlt-table-wrap{overflow:auto;max-height:min(60vh,520px);border:var(--dlt-border-w) solid var(--dlt-border);border-radius:10px;scrollbar-color:var(--dlt-border-strong) transparent}
.dlt-table-wrap::-webkit-scrollbar{width:9px;height:9px}
.dlt-table-wrap::-webkit-scrollbar-thumb{background:var(--dlt-border-strong);background-clip:padding-box;border:2px solid transparent;border-radius:999px}
.dlt-table{width:100%;min-width:640px;border-collapse:collapse;table-layout:fixed;font-size:12px}
.dlt-table th{position:sticky;top:0;z-index:1;background:var(--dlt-surface-glass);-webkit-backdrop-filter:blur(8px) saturate(140%);backdrop-filter:blur(8px) saturate(140%);text-align:left;font-weight:500;color:var(--dlt-text-faint);font-size:11px;letter-spacing:.02em;border-bottom:var(--dlt-border-w) solid var(--dlt-border);padding:7px 10px;white-space:nowrap}
.dlt-table td{padding:6px 10px;border-bottom:var(--dlt-border-w) solid var(--dlt-border);border-bottom-color:color-mix(in srgb,var(--dlt-border) 70%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dlt-text-dim)}
.dlt-table tbody tr{transition:background-color .12s ease}
.dlt-table tbody tr:hover{background:var(--dlt-row-hover)}
.dlt-table tbody tr:last-child td{border-bottom:0}
.dlt-table .dlt-right{text-align:right;font-variant-numeric:tabular-nums;color:var(--dlt-text)}
.dlt-table .dlt-name{color:var(--dlt-text);font-weight:500}
.dlt-table .dlt-command{color:var(--dlt-text-dim);font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px}
.dlt-sort{border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.dlt-sort:hover{color:var(--dlt-text)}
.dlt-sort:disabled{cursor:default;opacity:.5}
.dlt-state{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;border-radius:5px;background:var(--dlt-state-bg);color:var(--dlt-text-dim);font-size:10.5px;font-weight:600}
.dlt-state.is-run{background:color-mix(in srgb,var(--dlt-success) 15%,transparent);color:var(--dlt-success)}
.dlt-state.is-wait{background:color-mix(in srgb,var(--dlt-warn) 17%,transparent);color:var(--dlt-warn)}
.dlt-state.is-dead{background:color-mix(in srgb,var(--dlt-error) 15%,transparent);color:var(--dlt-error)}
.dlt-state.is-stop{background:color-mix(in srgb,var(--dlt-violet) 15%,transparent);color:var(--dlt-violet)}

/* ================================================================ chrome */
.dlt-footer{display:flex;flex-wrap:wrap;gap:4px 16px;color:var(--dlt-text-faint);font-size:11px;border-top:var(--dlt-border-w) solid var(--dlt-border);padding-top:12px}
/* The header button lives in the session header, outside .dlt-page, so its
   colors fall back to the host tokens when no page palette is in scope. */
.dlt-header-button{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:6px;background:none;color:var(--dlt-text-dim,var(--dsw-alias-label-secondary));cursor:pointer;padding:0;transition:background-color .15s ease,color .15s ease}
.dlt-header-button:hover{background:var(--dlt-surface-2,var(--dsw-alias-bg-layer-2));color:var(--dlt-text,var(--dsw-alias-label-primary))}
/* Pausing dims the trend lines, not the text: frozen readings must stay readable. */
.dlt-page[data-paused="true"] .dlt-spark{opacity:.65}

/* ================================================================ compact */
.dlt-compact .dlt-page-inner{padding:12px;gap:10px;max-width:none}
.dlt-compact .dlt-card{padding:12px 13px;gap:8px;border-radius:12px}
.dlt-compact .dlt-title{font-size:16px;line-height:22px}
.dlt-compact .dlt-sub{font-size:12px}
.dlt-compact .dlt-hero-value{font-size:24px}
.dlt-compact .dlt-spark{height:44px}
.dlt-compact .dlt-spark-empty{height:44px}
.dlt-compact .dlt-grid{grid-template-columns:minmax(0,1fr);gap:10px}
.dlt-compact .dlt-core-list{max-height:120px}
.dlt-compact .dlt-footer{border-top:0;padding-top:0}

@media (prefers-reduced-motion:reduce){
  .dlt-meter-fill,.dlt-card,.dlt-button,.dlt-select,.dlt-search,.dlt-table tbody tr{transition:none}
  .dlt-loading::before{animation:none;opacity:1}
}
`

    // -------------------------------------------------------------- primitives

    /** Inline monitor glyph drawn with the current text color. */
    function MonitorGlyph({ size }) {
      const edge = Number.isFinite(size) && size > 0 ? size : 16
      return h('svg', {
        width: edge,
        height: edge,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block' },
      },
        h('rect', { x: 2.5, y: 4, width: 19, height: 13, rx: 2.2 }),
        h('path', { d: 'M9 20h6M12 17v3' }),
        h('path', { d: 'M5.5 11h2.4l1.3-3.2 2.1 6 1.7-4 1 2.2h3.5' }),
      )
    }

    /** Card shell: title, optional aside, and body. */
    function Card({ tone, title, aside, children }) {
      return h('section', { className: tone === undefined ? 'dlt-card' : 'dlt-card is-' + tone },
        h('div', { className: 'dlt-card-head' },
          h('h2', { className: 'dlt-card-title' }, title),
          aside === undefined || aside === null ? null : h('span', { className: 'dlt-card-aside' }, aside),
        ),
        children,
      )
    }

    /** Usage meter with high-load tone. */
    function Meter({ value, label }) {
      const safe = Math.max(0, Math.min(100, Number(value) || 0))
      return h('div', {
        className: 'dlt-meter',
        role: 'progressbar',
        'aria-label': label,
        'aria-valuenow': Math.round(safe),
        'aria-valuetext': formatPercent(safe),
        'aria-valuemin': 0,
        'aria-valuemax': 100,
      }, h('div', {
        className: `dlt-meter-fill ${toneFor(safe)}`.trim(),
        style: { width: `${safe}%` },
      }))
    }

    /** One line of label/value pairs. */
    function KeyValue({ pairs }) {
      return h('div', { className: 'dlt-kv' }, pairs.map((pair, index) => {
        return h('span', { key: `${index}-${pair[0]}` }, pair[0], ' ', h('b', null, pair[1]))
      }))
    }

    /**
     * Sparkline drawn from a numeric history; a second series is optional.
     * Values are clamped to `ceiling`, and `non-scaling-stroke` keeps the line
     * width at any responsive size.
     */
    function Sparkline({ values, second, ceiling, label, emptyText }) {
      const points = Array.isArray(values) ? values.filter(Number.isFinite) : []
      if (points.length < 2) return h('div', { className: 'dlt-spark-empty' }, emptyText)
      const max = Math.max(Number(ceiling) || 1, 1)
      const pathFor = series => {
        const finite = series.filter(Number.isFinite)
        if (finite.length < 2) return ''
        const step = 100 / (finite.length - 1)
        return finite.map((value, index) => {
          const x = index * step
          const y = 100 - Math.max(0, Math.min(1, value / max)) * 100
          return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
        }).join(' ')
      }
      const main = pathFor(points)
      const secondValues = Array.isArray(second) ? second.filter(Number.isFinite) : []
      const secondary = secondValues.length < 2 ? '' : pathFor(secondValues)
      return h('svg', {
        className: 'dlt-spark',
        viewBox: '0 0 100 100',
        preserveAspectRatio: 'none',
        role: 'img',
        'aria-label': label,
        focusable: 'false',
      },
        h('path', { className: 'dlt-spark-area', d: `${main} L100 100 L0 100 Z` }),
        secondary === '' ? null : h('path', { className: 'dlt-spark-area is-second', d: `${secondary} L100 100 L0 100 Z` }),
        h('path', { className: 'dlt-spark-glow', d: main }),
        secondary === '' ? null : h('path', { className: 'dlt-spark-glow is-second', d: secondary }),
        h('path', { className: 'dlt-spark-line', d: main }),
        secondary === '' ? null : h('path', { className: 'dlt-spark-line is-second', d: secondary }),
      )
    }

    /** Banner used for loading failures; retry is offered for every kind. */
    function ErrorBanner({ error, t, onRetry, staleAt }) {
      const kind = error?.kind ?? 'unknown'
      let message = t('errorUnknown')
      if (kind === 'network' || kind === 'timeout') message = t('errorNetwork')
      else if (kind === 'forbidden') message = t('errorForbidden')
      else if (kind === 'unsupported') message = t('errorUnsupported')
      else if (kind === 'http') message = t('errorHttp', { status: error.status ?? '?' })
      return h('div', { className: 'dlt-banner', role: 'alert' },
        h('div', null,
          h('p', { className: 'dlt-banner-title' }, t('errorTitle')),
          h('p', { className: 'dlt-banner-text' }, message),
          staleAt > 0 ? h('p', { className: 'dlt-banner-text' }, t('staleNote', { time: formatClock(staleAt) })) : null,
        ),
        h('button', { type: 'button', className: 'dlt-button', onClick: onRetry }, t('retry')),
      )
    }

    /** One-second clock shared by the relative-update labels. */
    function useNow() {
      const [now, setNow] = useState(() => Date.now())
      useEffect(() => {
        const timer = setInterval(() => { setNow(Date.now()) }, 1000)
        return () => { clearInterval(timer) }
      }, [])
      return now
    }

    /**
     * Captions that swap in place while the control keeps one width.
     *
     * Every caption occupies the same grid cell, so the widest one reserves the
     * width and a state change never reflows the toolbar. The inactive captions
     * stay in the layout but are hidden from assistive technology.
     * @param {{ active: string, labels: Object<string, string> }} props - the
     *   visible caption id and every caption this control can show.
     * @returns {object} element.
     */
    function SwapLabel({ active, labels }) {
      return h('span', { className: 'dlt-swap' },
        Object.keys(labels).map(id => h('span', {
          key: id,
          'aria-hidden': id === active ? undefined : 'true',
        }, labels[id])),
      )
    }

    /** Header controls shared by both surfaces. */
    function Toolbar({ state, t }) {
      const now = useNow()
      const updated = formatUpdated(state.updatedAt, now, t)
      const stamp = formatClock(state.updatedAt)
      return h('div', { className: 'dlt-toolbar' },
        h('label', { className: 'dlt-field', title: t('themeHint') },
          h('span', null, t('theme')),
          h('span', { className: 'dlt-theme-dot', 'aria-hidden': 'true' }),
          h('select', {
            className: 'dlt-select',
            value: state.theme,
            'aria-label': t('theme'),
            onChange: event => { monitorStore.setTheme(event.target.value) },
          }, THEME_OPTIONS.map(option => h('option', { key: option.id, value: option.id }, option.label(t)))),
        ),
        h('label', { className: 'dlt-field' },
          h('span', null, t('interval')),
          h('select', {
            className: 'dlt-select',
            value: String(state.intervalMs),
            'aria-label': t('interval'),
            onChange: event => { monitorStore.setIntervalMs(Number(event.target.value)) },
          }, INTERVALS.map(ms => h('option', { key: ms, value: String(ms) }, t(`interval.${ms}`)))),
        ),
        h('button', {
          type: 'button',
          className: 'dlt-button',
          'aria-label': t('pauseRefresh'),
          'data-paused': state.paused,
          onClick: () => { monitorStore.setPaused(!state.paused) },
        }, h(SwapLabel, {
          active: state.paused ? 'resume' : 'pause',
          labels: { pause: t('pause'), resume: t('resume') },
        })),
        h('button', {
          type: 'button',
          className: 'dlt-button',
          'aria-busy': state.refreshing,
          onClick: () => { monitorStore.refresh() },
        }, h(SwapLabel, {
          active: state.refreshing ? 'refreshing' : 'refreshNow',
          labels: { refreshNow: t('refreshNow'), refreshing: t('refreshing') },
        })),
        updated === ''
          ? null
          : h('span', { className: 'dlt-updated', title: t('lastUpdated', { time: stamp }) }, updated),
        state.paused ? h('span', { className: 'dlt-badge is-warn' }, t('paused')) : null,
      )
    }

    // ----------------------------------------------------------------- cards

    /** CPU overview with per-core meters and the usage trend. */
    function CpuCard({ data, history, t, compact }) {
      const cpu = data.cpu
      const unavailable = cpu === null || cpu === undefined || hasWarning(data, 'cpu-unavailable')
      const waiting = cpu?.baseline === 'boot'
      const cores = Array.isArray(cpu?.cores) ? cpu.cores : []
      const visibleCores = compact ? cores.slice(0, 6) : cores
      const load = Array.isArray(data.host?.loadavg) ? data.host.loadavg : []
      const loadText = [0, 1, 2].map(index => {
        const value = load[index]
        return Number.isFinite(value) ? value.toFixed(2) : '—'
      }).join(' / ')
      return h(Card, {
        tone: 'cpu',
        title: t('cpu'),
        aside: h('span', { title: t('loadHint') }, `${t('loadShort')} ${loadText}`),
      },
        unavailable ? h('p', { className: 'dlt-warning' }, t('warningCpu')) : null,
        h('div', { className: 'dlt-hero' },
          h('span', { className: 'dlt-hero-value' }, unavailable || waiting ? '—' : formatPercent(cpu?.usagePercent ?? 0)),
          h('span', { className: 'dlt-hero-label' }, t('cpuUsage')),
        ),
        waiting ? h('p', { className: 'dlt-hint' }, t('waitingSample')) : null,
        h(Sparkline, {
          values: history.cpu,
          ceiling: 100,
          label: t('cpuTrend'),
          emptyText: t('trendPending'),
        }),
        h(KeyValue, {
          pairs: [
            [t('splitUser'), formatPercent(cpu?.userPercent ?? 0)],
            [t('splitSystem'), formatPercent(cpu?.systemPercent ?? 0)],
            [t('splitIowait'), formatPercent(cpu?.iowaitPercent ?? 0)],
            [t('splitIdle'), formatPercent(cpu?.idlePercent ?? 0)],
          ],
        }),
        visibleCores.length === 0 ? null : h('div', { className: 'dlt-core-list' },
          visibleCores.map(core => h('div', { className: 'dlt-core', key: core.name ?? core.index },
            h('span', null, t('core', { n: core.index })),
            h(Meter, { value: waiting ? 0 : core.usagePercent, label: t('core', { n: core.index }) }),
            h('b', null, waiting ? '—' : formatPercent(core.usagePercent)),
          )),
        ),
        compact && cores.length > visibleCores.length
          ? h('p', { className: 'dlt-empty' }, t('coresHidden', { shown: visibleCores.length }))
          : null,
        data.host?.cpuModel
          ? h('p', { className: 'dlt-empty', title: data.host.cpuModel }, `${t('cpuModel')}: ${data.host.cpuModel}`)
          : null,
      )
    }

    /** Memory and swap usage. */
    function MemoryCard({ data, t, compact }) {
      const memory = data.memory
      const unavailable = memory === null || memory === undefined || hasWarning(data, 'memory-unavailable')
      const swapTotal = memory?.swapTotalBytes ?? 0
      const pairs = [
        [t('used'), formatBytes(memory?.usedBytes ?? 0)],
        [t('available'), formatBytes(memory?.availableBytes ?? 0)],
      ]
      if (!compact) {
        pairs.push([t('free'), formatBytes(memory?.freeBytes ?? 0)])
        pairs.push([t('buffers'), formatBytes(memory?.buffersBytes ?? 0)])
        pairs.push([t('cached'), formatBytes(memory?.cachedBytes ?? 0)])
      }
      return h(Card, { tone: 'memory', title: t('memory'), aside: formatPercent(memory?.usedPercent ?? 0) },
        unavailable ? h('p', { className: 'dlt-warning' }, t('warningMemory')) : null,
        h('div', { className: 'dlt-hero' },
          h('span', { className: 'dlt-hero-value' }, unavailable ? '—' : formatBytes(memory?.usedBytes ?? 0)),
          h('span', { className: 'dlt-hero-label' }, unavailable ? '' : `/ ${formatBytes(memory?.totalBytes ?? 0)}`),
        ),
        h(Meter, { value: unavailable ? 0 : memory?.usedPercent ?? 0, label: t('memoryUsage') }),
        unavailable ? null : h(KeyValue, { pairs }),
        unavailable
          ? null
          : swapTotal > 0
          ? h('div', { className: 'dlt-rows' },
              h('div', { className: 'dlt-row' },
                h('span', null, t('swap')),
                h('b', null, `${formatBytes(memory?.swapUsedBytes ?? 0)} / ${formatBytes(swapTotal)}`),
              ),
              h(Meter, { value: memory?.swapUsedPercent ?? 0, label: t('swapUsage') }),
            )
          : h('p', { className: 'dlt-empty' }, t('swapDisabled')),
      )
    }

    /** Network throughput per interface plus the combined trend. */
    function NetworkCard({ data, history, t, compact, hideLoopback }) {
      const unavailable = data.network === null || data.network === undefined || hasWarning(data, 'network-unavailable')
      const all = Array.isArray(data.network?.interfaces) ? data.network.interfaces : []
      const rows = all.filter(row => !(hideLoopback && row.name === 'lo'))
      const visible = compact ? rows.slice(0, 4) : rows
      const rx = data.network?.totalRxBytesPerSec
      const tx = data.network?.totalTxBytesPerSec
      const combinedMax = Math.max(1024, ...history.rx, ...history.tx)
      return h(Card, {
        tone: 'network',
        title: t('network'),
        aside: h('span', null,
          h('span', { className: 'dlt-rx' }, `↓ ${formatRate(rx)}`),
          '  ',
          h('span', { className: 'dlt-tx' }, `↑ ${formatRate(tx)}`),
        ),
      },
        unavailable ? h('p', { className: 'dlt-warning' }, t('warningNetwork')) : null,
        h(Sparkline, {
          values: history.rx,
          second: history.tx,
          ceiling: combinedMax,
          label: t('networkTrend'),
          emptyText: t('trendPending'),
        }),
        h('div', { className: 'dlt-legend' },
          h('span', { className: 'dlt-rx' }, `↓ ${t('networkRx')}`),
          h('span', { className: 'dlt-tx' }, `↑ ${t('networkTx')}`),
        ),
        visible.length === 0
          ? unavailable ? null : h('p', { className: 'dlt-empty' }, t('noInterface'))
          : h('div', { className: 'dlt-rows' }, visible.map(row => h('div', { className: 'dlt-interface', key: row.name },
              h('span', { className: 'dlt-interface-name', title: row.name }, row.name),
              h('span', { className: 'dlt-rx', title: `${t('networkRx')} ${formatRate(row.rxBytesPerSec)}` },
                `↓ ${formatRate(row.rxBytesPerSec)}`),
              h('span', { className: 'dlt-tx', title: `${t('networkTx')} ${formatRate(row.txBytesPerSec)}` },
                `↑ ${formatRate(row.txBytesPerSec)}`),
            ))),
        h('label', { className: 'dlt-toolbar' },
          h('input', {
            type: 'checkbox',
            checked: hideLoopback,
            onChange: event => { monitorStore.setHideLoopback(event.target.checked) },
          }),
          h('span', null, t('hideLoopback')),
        ),
      )
    }

    /** Filesystem capacity and physical device throughput. */
    function StorageCard({ data, t, compact }) {
      const unavailable = data.disks === null || data.disks === undefined
        || hasWarning(data, 'mounts-unavailable') || hasWarning(data, 'diskstats-unavailable')
      const filesystems = Array.isArray(data.disks?.filesystems) ? data.disks.filesystems : []
      const devices = Array.isArray(data.disks?.devices) ? data.disks.devices : []
      const visible = compact ? filesystems.slice(0, 2) : filesystems
      return h(Card, { tone: 'storage', title: t('storage') },
        unavailable ? h('p', { className: 'dlt-warning' }, t('warningStorage')) : null,
        visible.length === 0
          ? unavailable ? null : h('p', { className: 'dlt-empty' }, t('noFilesystem'))
          : h('div', { className: 'dlt-rows' }, visible.map(fs => h('div', { className: 'dlt-fs', key: `${fs.device}:${fs.mount}` },
              h('div', { className: 'dlt-fs-head' },
                h('span', { className: 'dlt-fs-mount', title: `${fs.mount} (${fs.type})` }, fs.mount),
                h('span', { className: 'dlt-fs-meta' },
                  `${formatBytes(fs.usedBytes)} / ${formatBytes(fs.totalBytes)}`),
              ),
              h(Meter, { value: fs.usedPercent, label: `${t('used')} ${fs.mount}` }),
            ))),
        devices.length === 0
          ? null
          : h('div', { className: 'dlt-rows' }, devices.slice(0, compact ? 2 : 4).map(device => h('div', { className: 'dlt-row', key: device.name },
              h('span', null, h('b', null, device.name)),
              h('span', null,
                `${t('diskRead')} ${formatRate(device.readBytesPerSec)} · ${t('diskWrite')} ${formatRate(device.writeBytesPerSec)}`,
                compact ? '' : ` · ${t('diskBusy')} ${formatPercent(device.ioBusyPercent)}`,
              ),
            ))),
      )
    }

    /** Sortable, filterable process table (read-only). */
    function ProcessesCard({ data, state, t }) {
      const [query, setQuery] = useState('')
      const [sort, setSort] = useState('cpu')
      const [direction, setDirection] = useState('desc')
      const firstSample = (data.sampleIntervalMs ?? 1) === 0
      const rows = state.processRows
      const list = Array.isArray(data.processes?.list) ? data.processes.list : []
      // The first sample has no process CPU baseline, so a CPU sort would
      // silently order by memory; show the memory order until shares exist.
      const effectiveSort = firstSample && sort === 'cpu' ? 'mem' : sort
      const effectiveDirection = firstSample && sort === 'cpu' ? 'desc' : direction
      const { visible, matched } = useMemo(
        () => selectProcesses(list, query, effectiveSort, effectiveDirection, rows),
        [list, query, effectiveSort, effectiveDirection, rows],
      )
      const total = data.processes?.total ?? 0
      const toggleSort = key => {
        if (effectiveSort === key) setDirection(current => (current === 'asc' ? 'desc' : 'asc'))
        else {
          setSort(key)
          setDirection(key === 'pid' || key === 'name' ? 'asc' : 'desc')
        }
      }
      const sortButton = (key, label) => h('button', {
        type: 'button',
        className: 'dlt-sort',
        'aria-label': t('sortBy', { column: label }),
        disabled: key === 'cpu' && firstSample,
        title: key === 'cpu' && firstSample ? t('waitingSample') : undefined,
        onClick: () => { toggleSort(key) },
      }, label, effectiveSort === key ? (effectiveDirection === 'asc' ? ' ↑' : ' ↓') : '')
      const columns = [
        ['pid', t('pid')],
        ['name', t('processName')],
        [null, t('user')],
        ['cpu', t('cpuPercent')],
        ['mem', t('memPercent')],
        [null, t('processState')],
        [null, t('command')],
      ]
      return h(Card, {
        tone: 'process',
        title: h(Fragment, null, t('processes'), ' ', h('span', { className: 'dlt-badge' }, t('readOnlyBadge'))),
        aside: t('processTotal', { total }),
      },
        h('div', { className: 'dlt-tools' },
          h('input', {
            type: 'search',
            className: 'dlt-search',
            value: query,
            placeholder: t('processFilterPlaceholder'),
            'aria-label': t('processFilter'),
            onChange: event => { setQuery(event.target.value) },
          }),
          h('label', { className: 'dlt-toolbar dlt-field' },
            h('span', null, t('processRows')),
            h('select', {
              className: 'dlt-select',
              value: String(rows),
              'aria-label': t('processRows'),
              onChange: event => { monitorStore.setProcessRows(Number(event.target.value)) },
            }, [10, 20, 50, 60].map(value => h('option', { key: value, value: String(value) }, String(value)))),
          ),
          h('span', { className: 'dlt-count' }, `${matched} / ${total}`),
        ),
        visible.length === 0
          ? h('p', { className: 'dlt-empty' }, query.trim() !== ''
              ? (firstSample ? t('processSearchEmptyScoped', { total }) : t('processSearchEmpty'))
              : t('processEmpty'))
          : h('div', { className: 'dlt-table-wrap' },
              h('table', { className: 'dlt-table' },
                h('colgroup', null,
                  h('col', { style: { width: '76px' } }),
                  h('col', { style: { width: '150px' } }),
                  h('col', { style: { width: '96px' } }),
                  h('col', { style: { width: '66px' } }),
                  h('col', { style: { width: '66px' } }),
                  h('col', { style: { width: '58px' } }),
                  h('col', null),
                ),
                h('thead', null,
                  h('tr', null, columns.map(([key, label], index) => key === null
                    ? h('th', { key: `${label}-${index}` }, label)
                    : h('th', {
                        key,
                        'aria-sort': effectiveSort === key ? (effectiveDirection === 'asc' ? 'ascending' : 'descending') : 'none',
                      }, sortButton(key, label)))),
                ),
                h('tbody', null, visible.map(row => h('tr', { key: row.pid },
                  h('td', { className: 'dlt-right' }, String(row.pid)),
                  h('td', { className: 'dlt-name', title: row.name }, row.name),
                  h('td', { title: row.user }, row.user),
                  h('td', { className: 'dlt-right' }, firstSample ? '—' : formatPercent(row.cpuPercent)),
                  h('td', { className: 'dlt-right' }, formatPercent(row.memPercent)),
                  h('td', null, h('span', {
                    className: ['dlt-state', stateTone(row.state)].filter(Boolean).join(' '),
                    title: stateLabel(row.state, t),
                  }, row.state)),
                  h('td', { className: 'dlt-command', title: row.command }, row.command),
                ))),
              ),
            ),
        matched > visible.length
          ? h('p', { className: 'dlt-empty' }, t('processHidden', { n: matched - visible.length }))
          : null,
        data.processes?.truncated === true
          ? h('p', { className: 'dlt-empty' }, t('processMore'))
          : null,
      )
    }

    /** Compact top-process list for the narrow right column. */
    function TopProcesses({ data, t }) {
      const firstSample = (data.sampleIntervalMs ?? 1) === 0
      const rows = Array.isArray(data.processes?.list) ? data.processes.list.slice(0, 5) : []
      return h(Card, { tone: 'process', title: t('processes'), aside: String(data.processes?.total ?? 0) },
        rows.length === 0
          ? h('p', { className: 'dlt-empty' }, t('processEmpty'))
          : h('div', { className: 'dlt-rows' }, rows.map(row => h('div', { className: 'dlt-row', key: row.pid },
              h('span', { className: 'dlt-interface-name', title: `${row.pid} ${row.command}` },
                h('b', null, row.name), ` #${row.pid}`),
              h('span', null, `${firstSample ? '—' : formatPercent(row.cpuPercent)} · ${formatPercent(row.memPercent)}`),
            ))),
      )
    }

    // ----------------------------------------------------------------- pages

    /** One surface's shared state hook: subscribe plus retain the poller. */
    function useMonitor() {
      const state = useSyncExternalStore(monitorStore.subscribe, monitorStore.getSnapshot, monitorStore.getSnapshot)
      useEffect(() => monitorStore.retain(), [])
      return state
    }

    /**
     * One-line host identity for the header.
     * @param {object | null} data - latest snapshot.
     * @param {Function} t - namespace translate.
     * @returns {string} host identity text.
     */
    function subtitle(data, t) {
      if (data === null) return t('subtitle')
      const host = data.host ?? {}
      const parts = []
      if (host.hostname) parts.push(host.hostname)
      if (host.release) parts.push(`Linux ${host.release}`)
      if (Number.isFinite(host.uptimeSec)) parts.push(`${t('uptime')} ${formatUptime(host.uptimeSec, t)}`)
      return parts.join(' · ')
    }

    /**
     * Compose the page root class list for one surface.
     * @param {string} theme - selected theme id.
     * @param {boolean} compact - whether this is the narrow right-sidebar surface.
     * @returns {string} class attribute value.
     */
    function pageClass(theme, compact) {
      const names = ['dlt-page', 'dlt-theme-' + theme]
      if (compact) names.push('dlt-compact')
      return names.join(' ')
    }

    /** Full monitoring page in the central panel. */
    function MonitorPage(props) {
      const t = props.t
      const state = useMonitor()
      const data = state.data
      return h('div', { className: pageClass(state.theme, false), 'data-paused': state.paused },
        h('div', { className: 'dlt-page-inner' },
          h('header', { className: 'dlt-header' },
            h('div', null,
              h('h1', { className: 'dlt-title' }, t('title')),
              h('p', { className: 'dlt-sub' }, subtitle(data, t)),
            ),
            h('div', { className: 'dlt-header-actions' },
              h('button', {
                type: 'button',
                className: 'dlt-button',
                onClick: () => { props.closePanel() },
              }, t('backToConversation')),
              h(Toolbar, { state, t }),
            ),
          ),
          data === null
            ? state.status === 'error'
              ? h(ErrorBanner, { error: state.error, t, staleAt: 0, onRetry: () => { monitorStore.refresh() } })
              : h('div', { className: 'dlt-loading' }, t('loading'))
            : h(Fragment, null,
                state.status === 'error'
                  ? h(ErrorBanner, { error: state.error, t, staleAt: state.updatedAt, onRetry: () => { monitorStore.refresh() } })
                  : null,
                h('div', { className: 'dlt-grid' },
                  h(CpuCard, { data, history: state.history, t, compact: false }),
                  h(MemoryCard, { data, t, compact: false }),
                  h(NetworkCard, { data, history: state.history, t, compact: false, hideLoopback: state.hideLoopback }),
                  h(StorageCard, { data, t, compact: false }),
                ),
                h(ProcessesCard, { data, state, t }),
              ),
          h('footer', { className: 'dlt-footer' },
            h('span', null, t('footerSource')),
            h('span', null, t('readOnly')),
            h('span', null, t('processNote')),
          ),
        ),
      )
    }

    /** Compact page in the right sidebar. */
    function MonitorCompact(props) {
      const t = props.t
      const state = useMonitor()
      const data = state.data
      return h('div', { className: pageClass(state.theme, true), 'data-paused': state.paused },
        h('div', { className: 'dlt-page-inner' },
          h('header', { className: 'dlt-header' },
            h('div', null,
              h('h1', { className: 'dlt-title' }, t('title')),
              h('p', { className: 'dlt-sub' }, subtitle(data, t)),
            ),
            h('div', { className: 'dlt-compact-actions' },
              h('button', {
                type: 'button',
                className: 'dlt-button',
                title: t('openFullHint'),
                'aria-label': t('openFullHint'),
                onClick: () => { props.openPanel() },
              }, t('openFull')),
            ),
          ),
          h(Toolbar, { state, t }),
          data === null
            ? state.status === 'error'
              ? h(ErrorBanner, { error: state.error, t, staleAt: 0, onRetry: () => { monitorStore.refresh() } })
              : h('div', { className: 'dlt-loading' }, t('loading'))
            : h(Fragment, null,
                state.status === 'error'
                  ? h(ErrorBanner, { error: state.error, t, staleAt: state.updatedAt, onRetry: () => { monitorStore.refresh() } })
                  : null,
                h('div', { className: 'dlt-grid' },
                  h(CpuCard, { data, history: state.history, t, compact: true }),
                  h(MemoryCard, { data, t, compact: true }),
                  h(NetworkCard, { data, history: state.history, t, compact: true, hideLoopback: state.hideLoopback }),
                  h(StorageCard, { data, t, compact: true }),
                ),
                h(TopProcesses, { data, t }),
              ),
          h('footer', { className: 'dlt-footer' },
            h('span', null, t('footerSource')),
            h('span', null, t('readOnly')),
          ),
        ),
      )
    }

    /** Sidebar panel icon; the shell owns the row button and its label. */
    function MonitorSidebarIcon({ size }) {
      return h(MonitorGlyph, { size })
    }

    /** Session-header button that opens the compact right-sidebar page. */
    function MonitorHeaderButton(props) {
      const t = props.t
      return h('button', {
        type: 'button',
        className: 'dlt-header-button',
        title: t('header.open'),
        'aria-label': t('header.open'),
        onClick: () => { props.openMonitor() },
      }, h(MonitorGlyph, { size: 16 }))
    }

    /**
     * Register every surface once the owning slots exist.
     * @param {object} ctx - client context.
     * @returns {void}
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-linux-top: dictionaries')
      const t = ctx.locale.bind(NS)

      // One stylesheet for every surface, inserted with the plugin and removed
      // when it unloads; a header button can appear without a page mounted.
      ctx.effect(() => {
        const element = document.createElement('style')
        element.dataset.dshLinuxTop = ''
        element.textContent = STYLE_TEXT
        document.head.appendChild(element)
        return () => { element.remove() }
      }, 'dsh-linux-top: styles')

      // Every apply owns its store: a disposed store cannot poll again, so
      // reusing one after a disable/enable cycle would freeze the first load.
      const ownedStore = createMonitorStore()
      monitorStore = ownedStore
      ctx.effect(() => () => { ownedStore.dispose() }, 'dsh-linux-top: monitor store')

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: () => ({ closePanel: () => { ctx.layout.selectPanel(null) } }),
      }, MonitorPage))

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 30,
        locale: NS,
        label: () => t('panel'),
      }, MonitorSidebarIcon))

      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        title: () => t('panel'),
      }), 'dsh-linux-top: right-sidebar tab type')

      ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
        locale: NS,
        inject: () => ({ openPanel: () => { ctx.layout.selectPanel(PANEL_ID) } }),
      }, MonitorCompact))

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'dsh-linux-top-monitor',
        order: 30,
        locale: NS,
        inject: () => ({
          openMonitor: () => {
            // A second press on the same visible tab folds the column instead
            // of leaving a no-op reveal: the button becomes its own toggle.
            const active = ctx.sidebarRight.active()
            const open = ctx.sidebarRight.isExpanded()
              && active !== undefined && active.kind === TAB_KIND
            if (open) ctx.sidebarRight.toggleExpanded()
            else ctx.sidebarRight.openTab(TAB_KIND)
          },
        }),
      }, MonitorHeaderButton))
    }

    return {
      inject: ['slots', 'locale', 'layout', 'sidebarRight', 'sidebarRightTabs'],
      apply,
    }
  },
})
