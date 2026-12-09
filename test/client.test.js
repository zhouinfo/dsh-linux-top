/**
 * Module-shape tests for the browser half.
 *
 * The real page renders through DSH's React runtime, so this test only proves
 * the bundle registers the four surfaces under the expected keys and injects
 * the faces their components read. Rendering itself is verified in the running
 * page, not here.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'

/**
 * Load `client.js` into a minimal browser-shaped sandbox.
 * @returns {{ id: string, factory: Function }} the registered bundle.
 */
async function loadBundle() {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  let registered = null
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
  const windowStub = {
    __ModuleLoader__: {
      load(definition) {
        registered = definition
      },
    },
    localStorage: {
      getItem() { return null },
      setItem() {},
    },
  }
  const sandbox = {
    window: windowStub,
    document: documentStub,
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    fetch: async () => { throw new Error('network disabled in this test') },
    process: { env: {} },
  }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(registered !== null, 'client.js must register its factory')
  return registered
}

test('the browser bundle registers the expected identity and injection', async () => {
  const bundle = await loadBundle()
  assert.equal(bundle.id, '@local/dsh-linux-top')
  const fakeReact = { createElement: () => null, Fragment: 'fragment' }
  const module = bundle.factory(name => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected module ${name}`)
  })
  // The array comes from another vm context, so compare its values rather than
  // its prototype chain.
  assert.deepEqual(Array.from(module.inject), ['slots', 'locale', 'layout', 'sidebarRight', 'sidebarRightTabs'])
  assert.equal(typeof module.apply, 'function')
})

test('apply registers the four surfaces with their keys and injected faces', async () => {
  const bundle = await loadBundle()
  const fakeReact = { createElement: () => null, Fragment: 'fragment' }
  const module = bundle.factory(name => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected module ${name}`)
  })
  const registrations = []
  const tabs = []
  const effects = []
  const ctx = {
    effect(callback, label) {
      effects.push({ label, dispose: callback() })
      return () => {}
    },
    locale: {
      register() { return () => {} },
      bind() { return (key, params) => (params === undefined ? key : `${key}:${JSON.stringify(params)}`) },
    },
    slots: {
      inject(name, callback) {
        callback()
        return () => {}
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
    sidebarRightTabs: {
      register(definition) {
        tabs.push(definition)
        return () => {}
      },
    },
    layout: { selectPanel() {} },
    sidebarRight: { openTab() {} },
  }
  module.apply(ctx)

  const byName = name => registrations.filter(entry => entry.options.name === name)
  const main = byName('main')
  assert.equal(main.length, 1)
  assert.equal(main[0].options.key, 'linux-top')
  assert.equal(main[0].options.locale, 'linuxTop')
  assert.equal(typeof main[0].component, 'function')

  const panel = byName('sidebar.panellist')
  assert.equal(panel.length, 1)
  assert.equal(panel[0].options.id, 'linux-top')
  assert.equal(panel[0].options.label(), 'panel')
  assert.ok(panel[0].options.order > 0)

  const body = byName('sidebar.right.pane.tab')
  assert.equal(body.length, 1)
  assert.equal(body[0].options.key, '@local/dsh-linux-top/monitor')
  const injectedBody = body[0].options.inject()
  assert.equal(typeof injectedBody.openPanel, 'function')

  const header = byName('conversation.session.header.utilities')
  assert.equal(header.length, 1)
  assert.equal(header[0].options.id, 'dsh-linux-top-monitor')
  const injectedHeader = header[0].options.inject()
  assert.equal(typeof injectedHeader.openMonitor, 'function')

  assert.equal(tabs.length, 1)
  assert.equal(tabs[0].id, '@local/dsh-linux-top/monitor')
  assert.equal(tabs[0].kind, 'linuxTopMonitor')
  assert.equal(tabs[0].priority, 'extension')
  assert.equal(tabs[0].title(), 'panel')

  assert.ok(effects.some(effect => effect.label === 'dsh-linux-top: dictionaries'))
  assert.ok(effects.some(effect => effect.label === 'dsh-linux-top: styles'))
  assert.ok(effects.some(effect => effect.label === 'dsh-linux-top: right-sidebar tab type'))
})

test('the two dictionaries share one key set and cover every literal translate key', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  const zhStart = source.indexOf('const zh = {')
  const enStart = source.indexOf('const en = {')
  const stateKeysStart = source.indexOf('const STATE_KEYS')
  assert.ok(zhStart > 0 && enStart > zhStart && stateKeysStart > enStart, 'dictionary blocks must be findable')
  const zhBlock = source.slice(zhStart + 'const zh = '.length, enStart).trim().replace(/,$/, '')
  const enBlock = source.slice(enStart + 'const en = '.length, stateKeysStart).trim().replace(/,$/, '')
  const zh = vm.runInNewContext(`(${zhBlock})`)
  const en = vm.runInNewContext(`(${enBlock})`)
  const zhKeys = Object.keys(zh).sort()
  const enKeys = Object.keys(en).sort()
  assert.deepEqual(zhKeys, enKeys, 'both dictionaries must expose the same keys')

  const literalKeys = new Set()
  for (const match of source.matchAll(/\bt\('([a-zA-Z][a-zA-Z0-9_.]*)'/g)) literalKeys.add(match[1])
  // Dynamic families are addressed through templates; check their members here.
  for (const interval of [1000, 2000, 5000]) literalKeys.add(`interval.${interval}`)
  for (const state of ['S', 'R', 'D', 'Z', 'T', 'I', 'X', 'W', 'P']) literalKeys.add(`state.${state}`)
  const missing = [...literalKeys].filter(key => !(key in zh))
  assert.deepEqual(missing, [], `missing dictionary keys: ${missing.join(', ')}`)
  const unused = zhKeys.filter(key => !literalKeys.has(key))
  assert.deepEqual(unused, [], `unused dictionary keys: ${unused.join(', ')}`)
})

test('toolbar captions keep one width while they swap', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  // Both captions share one grid cell, so a swap cannot resize its button and
  // the hidden caption still reserves the wider state's width.
  assert.match(source, /\.dlt-swap\{display:inline-grid;grid-template-areas:'swap';place-items:center\}/)
  assert.match(source, /\.dlt-swap>span\{grid-area:swap\}/)
  assert.match(source, /\.dlt-swap>span\[aria-hidden="true"\]\{visibility:hidden\}/)
  // The per-second relative label sits in a fixed, right-aligned slot instead
  // of pushing every control beside it.
  assert.match(source, /\.dlt-updated\{flex:none;inline-size:9em;text-align:right;/)
  // Both swapping buttons render through the stacking helper, not a ternary
  // whose text length changes the button width once per second.
  assert.equal((source.match(/h\(SwapLabel, \{/g) ?? []).length, 2)
  assert.doesNotMatch(source, /state\.refreshing \? t\('refreshing'\) : t\('refreshNow'\)/)
  assert.doesNotMatch(source, /state\.paused \? t\('resume'\) : t\('pause'\)/)
})
