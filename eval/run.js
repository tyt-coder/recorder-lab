// Prints the eval report. Run with `node eval/run.js`; add `--json` for a machine-readable report.
import {evaluate} from './score.js'

const report = evaluate()
if (process.argv.includes('--json')) console.log(JSON.stringify(report,null,2))
else for (const [name,r] of Object.entries(report)) {
  const pct = (a,b) => `${Math.round(a/b*100)}%`.padStart(4)
  console.log(`\n${name}: ${r.whole}/${r.cases} cases fully right (${pct(r.whole,r.cases).trim()})`)
  for (const [key,f] of Object.entries(r.fields)) console.log(`  ${key.padEnd(10)} ${pct(f.right,f.total)}  ${f.right}/${f.total}`)
  for (const m of r.misses) console.log(`  ✗ ${m.text}\n      ${m.wrong.join('\n      ')}`)
}
