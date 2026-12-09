// Prints the eval report. Run with `node eval/run.js`; add `--json` for a machine-readable report.
import {evaluate,scoreInsights} from './score.js'
import {devSeeds,heldOutSeeds} from './insight-cases.js'

const report = evaluate(), insightReport = {'insights (dev)':scoreInsights(devSeeds),'insights (held out)':scoreInsights(heldOutSeeds)}
if (process.argv.includes('--json')) console.log(JSON.stringify({...report,...insightReport},null,2))
else for (const [name,r] of Object.entries(report)) {
  const pct = (a,b) => `${Math.round(a/b*100)}%`.padStart(4)
  console.log(`\n${name}: ${r.whole}/${r.cases} cases fully right (${pct(r.whole,r.cases).trim()})`)
  for (const [key,f] of Object.entries(r.fields)) console.log(`  ${key.padEnd(10)} ${pct(f.right,f.total)}  ${f.right}/${f.total}`)
  for (const m of r.misses) console.log(`  ✗ ${m.text}\n      ${m.wrong.join('\n      ')}`)
}
if (!process.argv.includes('--json')) for (const [name,r] of Object.entries(insightReport)) {
  console.log(`\n${name}: found ${r.found}/${r.plants} planted patterns, ${r.falseAlarms.length} false alarm${r.falseAlarms.length === 1 ? '' : 's'}`)
  for (const m of r.misses) console.log(`  ✗ ${m}`)
  for (const f of r.falseAlarms) console.log(`  ! ${f}`)
}
