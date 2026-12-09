/**
 * Render smoke tests for the browser half.
 *
 * A tiny React double plus a recursive renderer executes every component with
 * real collector output, so a missing prop, an undefined field or a bad hook
 * path fails here instead of only in the running page. It does not replace
 * visual verification in the browser.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'
import { createMonitor } from '../lib/collector.js'

/**
 * Load the bundle and return its factory plus the sandbox's mutable network.
 * @returns {Promise<{ factory: Function, network: { fetch: Function } }>} registered bundle.
 */
async function loadClient() {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  let registered = null
  const network = {
    fetch: async () => { throw new Error('network not configured') },
  }
  const documentStub = {
    baseURI: 'https://example.test/',
    visibilityState: 'visible',
    addEventListener() {},
    removeEventListener() {},
    createElement() {
      return { dataset: {}, textContent: '', remove() {} }
    },
    head: { appendChild() {} },
  }
  const sandbox = {
    window: {
      __ModuleLoader__: { load(definition) { registered = definition } },
      localStorage: { getItem() { return null }, setItem() {} },
    },
    document: documentStub,
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    fetch: (...args) => network.fetch(...args),
  }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(registered !== null)
  return { ...registered, network }
}

/**
 * Build a React double whose hooks run synchronously enough to render one
 * component tree; effects run immediately and their cleanups are collected.
 * @returns {object} React double.
 */
function createReactDouble(cleanups) {
  const createElement = (type, props, ...children) => ({
    type,
    props: { ...(props ?? {}), ...(children.length === 0 ? {} : { children }) },
  })
  return {
    createElement,
    Fragment: 'Fragment',
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect(effect) {
      const cleanup = effect()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
    useMemo(factory) {
      return factory()
    },
    useSyncExternalStore(_subscribe, getSnapshot) {
      return getSnapshot()
    },
  }
}

/**
 * Walk an element tree, invoking every function component.
 * @param {unknown} node - element, array, or text.
 * @returns {string} flattened text with tag names for assertions.
 */
function render(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(render).join('')
  if (typeof node.type === 'function') return render(node.type(node.props ?? {}))
  const className = node.props?.className
  const attribute = typeof className === 'string' && className !== '' ? ` class="${className}"` : ''
  const children = node.props?.children
  if (children === undefined) return `<${node.type}${attribute}/>`
  return `<${node.type}${attribute}>${render(children)}</${node.type}>`
}

test('every surface renders with a live snapshot without throwing', async () => {
  const monitor = createMonitor({ minIntervalMs: 0 })
  const firstSnapshot = await monitor.snapshot({ limit: 20 })
  await new Promise(resolve => setTimeout(resolve, 40))
  const secondSnapshot = await monitor.snapshot({ limit: 20, force: true })
  const bundle = await loadClient()
  const cleanups = []
  const ReactDouble = createReactDouble(cleanups)
  const module = bundle.factory(name => {
    if (name === 'react') return ReactDouble
    throw new Error(`unexpected module ${name}`)
  })

  const registrations = new Map()
  const ctx = {
    effect(callback) {
      const cleanup = callback()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
      return () => {}
    },
    locale: {
      register() { return () => {} },
      bind() { return (key, params) => (params === undefined ? key : `${key}${JSON.stringify(params)}`) },
    },
    slots: {
      inject(_name, callback) { callback(); return () => {} },
      register(options, component) {
        registrations.set(`${options.name}:${options.key ?? options.id ?? ''}`, { options, component })
        return () => {}
      },
    },
    sidebarRightTabs: { register() { return () => {} } },
    layout: { selectPanel() {} },
    sidebarRight: { openTab() {} },
  }
  module.apply(ctx)
  const t = key => key

  try {
    const page = registrations.get('main:linux-top')
    assert.ok(page !== undefined, 'main panel must be registered')
    // A render kicks the store's retain() and starts the first request.
    const loadingTree = render(ReactDouble.createElement(page.component, { t, closePanel() {} }))
    assert.match(loadingTree, /dlt-page/)
    assert.match(loadingTree, /dlt-loading/)
    assert.match(loadingTree, /dlt-toolbar/)
    // The default palette follows the host theme; the picker lists every choice.
    assert.match(loadingTree, /dlt-theme-auto/)
    assert.match(loadingTree, /dlt-theme-dot/)
    assert.match(loadingTree, /themeAuto/)
    // Both captions live in the tree at once: the hidden one reserves the
    // button width, so the refresh swap never reflows the toolbar.
    assert.match(loadingTree, /class="dlt-swap"><span>refreshNow<\/span><span>refreshing<\/span>/)
    assert.match(loadingTree, /class="dlt-swap"><span>pause<\/span><span>resume<\/span>/)

    let fetches = 0
    bundle.network.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => (fetches++ === 0 ? firstSnapshot : secondSnapshot),
    })
    await new Promise(resolve => setTimeout(resolve, 120))

    const tree = render(ReactDouble.createElement(page.component, { t, closePanel() {} }))
    assert.match(tree, /dlt-grid/)
    assert.match(tree, /dlt-card/)
    assert.match(tree, /dlt-card is-cpu/)
    assert.match(tree, /dlt-card is-memory/)
    assert.match(tree, /dlt-table/)
    // The first successful sample is one history point, so the sparkline shows
    // its short-history placeholder until the next poll adds a second point.
    assert.match(tree, /dlt-spark-empty/)
    assert.match(tree, /processName/)
    // The relative update label owns a fixed slot in the toolbar.
    assert.match(tree, /class="dlt-updated"/)

    // The next automatic poll adds the second history point, so the sparklines
    // and the interval-based CPU shares become visible.
    await new Promise(resolve => setTimeout(resolve, 2200))
    const liveTree = render(ReactDouble.createElement(page.component, { t, closePanel() {} }))
    assert.match(liveTree, /dlt-spark-line/)
    assert.match(liveTree, /dlt-spark-area/)
    assert.match(liveTree, /\d\.\d%/)

    const compact = registrations.get('sidebar.right.pane.tab:@local/dsh-linux-top/monitor')
    assert.ok(compact !== undefined)
    const compactTree = render(ReactDouble.createElement(compact.component, { t, openPanel() {} }))
    assert.match(compactTree, /dlt-compact/)
    assert.match(compactTree, /dlt-theme-auto/)
    assert.match(compactTree, /dlt-card/)

    const header = registrations.get('conversation.session.header.utilities:dsh-linux-top-monitor')
    assert.ok(header !== undefined)
    const headerTree = render(ReactDouble.createElement(header.component, { t, openMonitor() {} }))
    assert.match(headerTree, /dlt-header-button/)

    const icon = registrations.get('sidebar.panellist:linux-top')
    assert.ok(icon !== undefined)
    const iconTree = render(ReactDouble.createElement(icon.component, { size: 18 }))
    assert.match(iconTree, /svg/)
  } finally {
    for (const cleanup of cleanups.reverse()) cleanup()
  }
})
