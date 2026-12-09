// Small, explainable statistics for the insight detectors. Robust methods (medians, rank tests)
// so one splurge can't make a pattern. Pure functions on plain numbers.

// The p-th quantile (0..1) with linear interpolation, rounded to an integer (amounts are minor units).
export function quantile(values,p) {
  if (!values.length) return 0
  const s = [...values].sort((a,b)=>a-b), at = (s.length-1)*p, lo = Math.floor(at), hi = Math.ceil(at)
  return Math.round(s[lo]+(s[hi]-s[lo])*(at-lo))
}

const middle = values => { const s = [...values].sort((a,b)=>a-b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m-1]+s[m])/2 }

// Theil–Sen line through evenly spaced points: the median of every pairwise slope, then the median
// intercept. Unmoved by a single extreme month.
export function theilSen(values) {
  const slopes = []
  for (let i = 0; i < values.length; i++) for (let j = i+1; j < values.length; j++) slopes.push((values[j]-values[i])/(j-i))
  const slope = slopes.length ? middle(slopes) : 0
  return {slope,intercept:values.length ? middle(values.map((v,i)=>v-slope*i)) : 0}
}

// Standard normal CDF (Abramowitz and Stegun 7.1.26, error below 1.5e-7).
export function normalCdf(z) {
  const t = 1/(1+0.3275911*Math.abs(z)/Math.SQRT2)
  const erf = 1-t*(0.254829592+t*(-0.284496736+t*(1.421413741+t*(-1.453152027+t*1.061405429))))*Math.exp(-z*z/2)
  return z >= 0 ? (1+erf)/2 : (1-erf)/2
}

// Mann–Kendall test for a monotonic trend: S counts rising pairs minus falling pairs; under no trend
// it is roughly normal. Returns S, z (with continuity correction) and the two-sided p-value. Ties
// count as neither, and the variance is not reduced for them, which only makes the test stricter.
export function mannKendall(values) {
  const n = values.length
  let s = 0
  for (let i = 0; i < n; i++) for (let j = i+1; j < n; j++) s += Math.sign(values[j]-values[i])
  const variance = n*(n-1)*(2*n+5)/18
  const z = variance ? (s-Math.sign(s))/Math.sqrt(variance) : 0
  return {s,z,p:2*(1-normalCdf(Math.abs(z)))}
}

// Mann–Whitney U test: are values in `a` typically larger than in `b`? Ranks both together (ties get
// their average rank) and returns the one-sided p-value from the normal approximation.
export function mannWhitney(a,b) {
  const all = [...a.map(v=>[v,0]),...b.map(v=>[v,1])].sort((x,y)=>x[0]-y[0]), ranks = new Array(all.length)
  for (let i = 0; i < all.length;) { let j = i; while (j < all.length && all[j][0] === all[i][0]) j++; for (let k = i; k < j; k++) ranks[k] = (i+j+1)/2; i = j }
  const n1 = a.length, n2 = b.length, r1 = all.reduce((s,[,g],i)=>g ? s : s+ranks[i],0)
  const u = r1-n1*(n1+1)/2, mean = n1*n2/2, sd = Math.sqrt(n1*n2*(n1+n2+1)/12)
  return {u,p:sd ? 1-normalCdf((u-mean-0.5)/sd) : 1}
}
