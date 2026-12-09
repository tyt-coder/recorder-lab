import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,scoreInsights} from '../eval/score.js'
import {devSeeds} from '../eval/insight-cases.js'

// The dev cases are the parsers' spec: a change that breaks one is a regression. Held-out cases
// are only reported by `node eval/run.js`, so they keep measuring how the rules cope with new wording.
test('every dev eval case still parses as labelled',()=>{
  const report = evaluate()
  for (const name of ['questions (dev)','entries (dev)']) assert.deepEqual(report[name].misses,[],name)
})

test('the insight detectors find every planted pattern on the dev seeds and nothing else',()=>{
  const r = scoreInsights(devSeeds)
  assert.deepEqual(r.misses,[]); assert.deepEqual(r.falseAlarms,[])
})
