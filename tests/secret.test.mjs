import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import '../public/secret/lights.js'

const root = new URL('../public/secret/', import.meta.url)
const source = file => readFileSync(new URL(file,root),'utf8')

test('both secret pages and all of their dependencies work under the original public paths', () => {
  for (const file of ['index.html', 'easteregg.html']) {
    const html = source(file)
    assert.match(html, /href="\/"/)
    assert.doesNotMatch(html, /<script type="module"/)
    const dependencies = [...html.matchAll(/(?:src=|url\()"([^"]+)"/g)]
    assert.ok(dependencies.length >= 3)
    for (const [, name] of dependencies) {
      assert.match(name, /^\.\.?\//)
      assert.ok(existsSync(new URL(name,root)), name)
    }
  }
  assert.match(source('index.html'), /id="light-area"/)
  assert.match(source('index.html'), /class="panel-subtitle"[^>]*>输入“[^”]+”/)
})

test('the entry script and destination resolve on both hosted URLs and on disk', () => {
  const script = source('index.html').match(/<script src="([^"]+)"/)[1]
  const destination = source('gate.js').match(/location\.href = '([^']+)'/)[1]
  const hosted = new URL('https://example.org/secret/')
  for (const [entry, folder] of [
    ['https://example.org/secret', hosted],
    ['https://example.org/secret/?from=home', hosted],
    ['https://example.org/secret/index.html', hosted],
    [new URL('index.html', root), root]
  ]) {
    assert.equal(new URL(script, entry).href, new URL('gate.js', folder).href)
    assert.equal(new URL(destination, entry).href, new URL('easteregg.html', folder).href)
  }
})

test('the Bund uses the uncropped 16:9 original with a separate interaction layer', () => {
  const html = source('easteregg.html')
  const image = readFileSync(new URL('../img/cityscape-with-girl.png', root))
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[2048,1152])
  assert.match(html, /<img src="\.\.\/img\/cityscape-with-girl\.png"[^>]+class="background-image"/)
  assert.match(html, /object-fit: contain/)
  assert.match(html, /<canvas aria-hidden="true">/)
  assert.match(html, /id="girl-area"/)
  assert.match(html, /src="\.\.\/img\/qq-qrcode\.png"/)
  assert.doesNotMatch(source('lights.js'), /drawImage|getImageData|putImageData/)
})

function effectLayer() {
  const marks = []
  const pen = {
    clearRect() { marks.length = 0 },
    createRadialGradient() { return { addColorStop() {} } },
    fillRect(x,y,w,h) {
      assert.ok([x,y,w,h,this.globalAlpha].every(Number.isFinite))
      assert.ok(this.globalAlpha >= 0 && this.globalAlpha <= 1)
      if (this.globalAlpha) marks.push([x,y,w,h])
    }
  }
  const drawing = globalThis.RiverLights({ getContext: () => pen })
  return { drawing, marks }
}

test('fireworks, trails and water return to an empty canvas with no idle frames', () => {
  const { drawing, marks } = effectLayer()
  const point = { x: 100, y: 95 }
  assert.equal(drawing.paint(0), false)
  assert.equal(marks.length, 0)
  for (const start of [
    () => drawing.launch(point, 1, 1),
    () => drawing.launch(point, 1, 3),
    () => drawing.trail(point, {x:205,y:300}, 1),
    () => drawing.ripples({x:123,y:300},1)
  ]) {
    start()
    for (const time of [1.04,1.7]) {
      assert.equal(drawing.paint(time),true)
      assert.ok(marks.length)
    }
    assert.equal(drawing.paint(4),false)
    assert.equal(marks.length,0)
  }
})

test('the three distinct landmarks unlock one show in any order, repeated taps do not count twice', () => {
  const names = ['spire','pearl','sign']
  for (const a of names) for (const b of names) {
    if (a === b) continue
    const c = names.find(name => name !== a && name !== b)
    const {drawing,marks} = effectLayer()
    for (const name of [a,b,a]) {
      drawing.landmark(name,0)
      assert.equal(drawing.paint(.5),true)
      assert.ok(marks.length)
      assert.equal(drawing.paint(3),false)
    }
    drawing.landmark(c,4)
    drawing.paint(5.2)
    const burst = marks.length
    drawing.paint(8)
    drawing.landmark(c,9)
    drawing.paint(10.2)
    assert.ok(burst > marks.length + 350)
    assert.ok(marks.length > 0)
  }
})

test('reduced motion has a complete still frame and can be cleared immediately', () => {
  const {drawing,marks} = effectLayer()
  drawing.launch({x:370,y:48},0,3)
  drawing.paint(.01,true)
  assert.ok(marks.length>100)
  const still = marks.slice()
  drawing.paint(.81,true)
  assert.deepEqual(marks,still)
  drawing.clear()
  assert.equal(marks.length,0)
  assert.equal(drawing.paint(.95),false)
})

test('long strokes have bounded drawing work', () => {
  const {drawing,marks} = effectLayer()
  for(let j=0;j<2000;j++) drawing.trail({x:2,y:8}, {x:618,y:300}, 1)
  drawing.paint(1.22)
  assert.ok(marks.length>0 && marks.length<=72*32)
  assert.equal(drawing.paint(3),false)
})
