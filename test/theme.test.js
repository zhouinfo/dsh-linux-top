/**
 * Palette tests for the browser half.
 *
 * The theme picker promises readable text in every palette, so these tests
 * parse the token blocks out of client.js and check WCAG contrast instead of
 * trusting hand-picked colors. They also pin the theme registry to the CSS.
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

/**
 * Relative luminance of a 6-digit hex color.
 * @param {string} hex - color such as `#1a2b3c`.
 * @returns {number} luminance in 0..1.
 */
function luminance(hex) {
  const channels = hex.replace('#', '').match(/.{2}/g).map(pair => Number.parseInt(pair, 16) / 255)
  const linear = channels.map(value => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

/**
 * WCAG 2.1 contrast ratio between two hex colors.
 * @param {string} foreground - text color.
 * @param {string} background - surface color.
 * @returns {number} ratio from 1 to 21.
 */
function contrast(foreground, background) {
  const left = luminance(foreground)
  const right = luminance(background)
  const [high, low] = left > right ? [left, right] : [right, left]
  return (high + 0.05) / (low + 0.05)
}

/**
 * Read the theme ids declared in the bundle.
 * @param {string} source - client.js text.
 * @returns {string[]} theme ids.
 */
function readThemes(source) {
  const match = source.match(/const THEMES = \[([^\]]+)\]/)
  assert.ok(match !== null, 'client.js must declare its theme ids')
  return match[1].split(',').map(entry => entry.trim().replace(/^'|'$/g, ''))
}

/**
 * Slice one palette block out of the stylesheet.
 * @param {string} source - client.js text.
 * @param {string} id - theme id.
 * @returns {string} the block, including its selector.
 */
function palette(source, id) {
  const start = source.indexOf(`.dlt-page.dlt-theme-${id}{`)
  assert.ok(start >= 0, `theme ${id} must have a palette block`)
  const end = source.indexOf('}', start)
  assert.ok(end > start, `theme ${id} palette block must be closed`)
  return source.slice(start, end)
}

/**
 * Read one hex token from a palette block.
 * @param {string} block - palette declarations.
 * @param {string} name - token name without the leading dashes.
 * @returns {string} hex color.
 */
function token(block, name) {
  const match = block.match(new RegExp(`--dlt-${name}:(#[0-9a-fA-F]{6});`))
  assert.ok(match !== null, `palette must define --dlt-${name} as a hex color`)
  return match[1]
}

test('every offered theme has a palette and the default inherits DSH tokens', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  const themes = readThemes(source)
  assert.deepEqual(themes, ['auto', 'light', 'dark', 'midnight', 'warm', 'contrast'])
  assert.match(source, /--dlt-text:var\(--dsw-alias-label-primary\)/)
  assert.match(source, /--dlt-accent:var\(--dsw-alias-state-business-primary/)
  for (const id of themes.filter(theme => theme !== 'auto')) {
    const block = palette(source, id)
    assert.match(block, /color-scheme:(light|dark)/, `theme ${id} must declare its color scheme`)
    for (const name of ['bg', 'surface', 'surface-2', 'text', 'text-dim', 'text-faint', 'accent', 'violet', 'teal', 'amber', 'success', 'warn', 'error', 'track', 'state-bg', 'row-hover', 'focus']) {
      token(block, name)
    }
  }
  for (const id of ['dark', 'midnight']) {
    assert.match(palette(source, id), /color-scheme:dark/)
  }
  for (const id of ['light', 'warm', 'contrast']) {
    assert.match(palette(source, id), /color-scheme:light/)
  }
})

test('every palette keeps text and accents readable on its surfaces', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  for (const id of readThemes(source).filter(theme => theme !== 'auto')) {
    const block = palette(source, id)
    const surface = token(block, 'surface')
    const surfaceTwo = token(block, 'surface-2')
    const background = token(block, 'bg')
    assert.ok(contrast(token(block, 'text'), surface) >= 7, `${id}: primary text needs 7:1 on a card`)
    assert.ok(contrast(token(block, 'text'), background) >= 4.5, `${id}: primary text needs 4.5:1 on the page`)
    for (const name of ['text-dim', 'text-faint']) {
      assert.ok(contrast(token(block, name), surface) >= 4.5, `${id}: ${name} needs 4.5:1 on a card`)
      assert.ok(contrast(token(block, name), surfaceTwo) >= 4.5, `${id}: ${name} needs 4.5:1 on the raised surface`)
    }
    for (const name of ['accent', 'violet', 'teal', 'amber', 'success', 'warn', 'error']) {
      assert.ok(contrast(token(block, name), surface) >= 4.5, `${id}: ${name} needs 4.5:1 on a card`)
    }
  }
})

test('the theme picker persists the choice and is wired into both surfaces', async () => {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  assert.match(source, /theme: prefs\.theme \?\? DEFAULT_THEME/)
  assert.match(source, /theme: THEMES\.includes\(parsed\.theme\)/)
  assert.match(source, /theme: state\.theme/)
  assert.match(source, /function setTheme\(theme\)/)
  assert.match(source, /monitorStore\.setTheme\(event\.target\.value\)/)
  assert.match(source, /pageClass\(state\.theme, false\)/)
  assert.match(source, /pageClass\(state\.theme, true\)/)
})
