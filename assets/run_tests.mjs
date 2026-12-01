// run_tests.mjs — the numeric tests of tests.html, run headless with deno (there is no node on this Mac):
//   deno run --allow-read IP_Web/assets/run_tests.mjs
// Loads the engine, the chapter helper files that run without a browser (chN_M.js), and every tests*.js file of this folder.
const here = new URL(".", import.meta.url), names = [];
for await (const e of Deno.readDir(here)) names.push(e.name);
names.sort();
for (const f of ["ip.js", "ip3d.js", ...names.filter(n => /^ch\d+_\d+\.js$/.test(n))]) await import(new URL(f, here).href);
for (const f of names.filter(n => /^tests.*\.js$/.test(n))) await import(new URL(f, here).href);
let n = 0, bad = 0;
globalThis.IPTESTS((name, got, exp, tol = 1e-6) => { n++; const ok = typeof exp === "string" ? String(got) === exp : Math.abs(+got - exp) <= tol;
  if (!ok) { bad++; console.log(`FAIL ${n} ${name}: got ${got}, expected ${exp}`); } });
console.log(bad ? `${bad} of ${n} FAILED` : `ALL PASS (${n} tests)`);
if (bad) Deno.exit(1);
