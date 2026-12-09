// What the insight detectors should find in the sample. The sample plants four true patterns
// (lib/sample.js); each case names the alert a person would want for it. The same sample made with
// `plant: false` has no patterns, so any alert there is a false alarm. Seeds change every random
// amount and date. Dev seeds may guide changes to the detectors; held-out seeds never do.
export const TODAY = '2026-12-09'
export const planted = [
  {kind:'trend',key:'Food & drink',direction:'up',why:'food amounts rise 6% of the first month each month'},
  {kind:'price',key:'streaming',direction:'up',why:'Streaming goes from 54.90 to 59.90 two months ago'},
  {kind:'weekday',key:'5',direction:'up',why:'an extra dinner out on most Saturdays'},
  {kind:'expense',key:'new laptop',direction:'up',why:'a 4,200 laptop today, against shopping under 300'},
]
export const devSeeds = [7]
export const heldOutSeeds = [11,23,42]
