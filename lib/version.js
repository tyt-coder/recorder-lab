// The version the page is running, and what each release changed. The service worker's cache name
// is 'recorder-lab-v' + VERSION (tests/version.test.js checks they agree), so a release bumps both.
export const VERSION = 8

export const RELEASES = [
  {version:8,date:'2026-12-09',notes:['Four tabs: Overview, Insights, Explore, Ask','Add expenses for Recorder moved to the data sheet, with a count of drafts waiting']},
  {version:7,date:'2026-12-09',notes:['Explore: tap to open the level below (a category’s names, a month’s days)','See the expenses behind any bar, row, cell or view','Split by a second field, as stacked bars or a heatmap','Ask: open any answer in Explore']},
  {version:6,date:'2026-12-09',notes:['Money in and out: savings rate month by month','Net worth: cash and investments, how it moved over a year, and investment gains','Settings: the version you are running, update check and this history']},
  {version:5,date:'2026-12-09',notes:['Insights: unusual expenses, trends, price changes, weekly rhythm, committed costs','Overview: a likely month end with a range, and what drove the month','Undo in Explore keeps the currency you chose']},
  {version:4,date:'2026-12-09',notes:['Explore: build your own view of spending, like a pivot table']},
  {version:3,date:'2026-12-09',notes:['A bolder flask icon']},
  {version:2,date:'2026-12-09',notes:['A flask icon that matches Recorder']},
  {version:1,date:'2026-12-09',notes:['Recorder Lab as an offline web app: Overview, Insights, Ask and Add']},
]
