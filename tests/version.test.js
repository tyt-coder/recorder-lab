import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {RELEASES,VERSION} from '../lib/version.js'

const sw = readFileSync(new URL('../sw.js',import.meta.url),'utf8')

test('the version shown is the one the service worker caches',()=>{
  assert.equal(sw.match(/cacheName = '([^']+)'/)[1],`recorder-lab-v${VERSION}`)
  assert.equal(RELEASES[0].version,VERSION)
  assert.deepEqual(RELEASES.map(r=>r.version),RELEASES.map((_,i)=>VERSION-i))
})

test('every file the app loads is cached for offline use',()=>{
  const assets = [...sw.matchAll(/'([^']+\.(?:js|css|html|svg|png|webmanifest))'/g)].map(m=>m[1])
  for (const file of assets) assert.ok(existsSync(new URL('../'+file,import.meta.url)),file)
  // Every relative import of every cached script, followed from app.js.
  for (const file of assets.filter(f=>f.endsWith('.js'))) {
    const dir = file.includes('/') ? file.slice(0,file.lastIndexOf('/')+1) : ''
    for (const [,path] of readFileSync(new URL('../'+file,import.meta.url),'utf8').matchAll(/from '\.\/([\w./]+\.js)'/g))
      assert.ok(assets.includes(dir+path),`${file} imports ${dir+path}, which is not cached`)
  }
})
