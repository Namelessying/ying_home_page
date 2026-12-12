import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bindAppearance } from '../src/composables/appearance.js'

test('system follows live changes, switching to a manual choice detaches the listener', () => {
  const root = { dataset: {} }
  const query = new EventTarget()
  query.matches = false
  const detach = bindAppearance(query, 'system', root)
  assert.equal(root.dataset.theme, 'light')
  query.matches = true
  query.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.theme, 'dark')
  detach()
  bindAppearance(query, 'light', root)
  query.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.theme, 'light')
  query.matches = false
  bindAppearance(query, 'dark', root)
  query.dispatchEvent(new Event('change'))
  assert.equal(root.dataset.theme, 'dark')
})

test('system falls back to light without matchMedia and supports legacy listeners', () => {
  const root = { dataset: {} }
  bindAppearance(null, 'system', root)
  assert.equal(root.dataset.theme, 'light')
  let listener
  const query = { matches: true, addListener(fn) { listener = fn }, removeListener(fn) {
    assert.equal(fn, listener)
    listener = null
  } }
  const cleanup = bindAppearance(query, 'system', root)
  assert.equal(root.dataset.theme, 'dark')
  cleanup()
  assert.equal(listener, null)
})
