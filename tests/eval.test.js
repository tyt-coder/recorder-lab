import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate} from '../eval/score.js'

// The dev cases are the parsers' spec: a change that breaks one is a regression. Held-out cases
// are only reported by `node eval/run.js`, so they keep measuring how the rules cope with new wording.
test('every dev eval case still parses as labelled',()=>{
  const report = evaluate()
  for (const name of ['questions (dev)','entries (dev)']) assert.deepEqual(report[name].misses,[],name)
})
