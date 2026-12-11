import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const StatsEngine = require('../stats-engine.js');

const ITERATIONS = 300;
let totalChecked = 0;
const failures = [];

for (const tpl of StatsEngine.TEMPLATES) {
  for (let i = 0; i < ITERATIONS; i++) {
    const item = tpl.generate();
    totalChecked++;

    const allStrings = [item.q, item.exp, ...item.opts];
    for (const s of allStrings) {
      if (typeof s !== 'string' || s.includes('NaN') || s.includes('undefined') || s.includes('Infinity')) {
        failures.push(`[${tpl.id}] Invalid token in string: ${s}`);
      }
      // Count unescaped $ signs (exclude \$)
      const unescaped = s.replace(/\\\$/g, '');
      const dollarCount = (unescaped.match(/\$/g) || []).length;
      if (dollarCount % 2 !== 0) {
        failures.push(`[${tpl.id}] Unbalanced $ delimiter (${dollarCount}): ${s}`);
      }
    }

    if (item.opts.length !== 4) {
      failures.push(`[${tpl.id}] Expected 4 options, got ${item.opts.length}`);
    }
    const uniqueOpts = new Set(item.opts);
    if (uniqueOpts.size !== 4) {
      failures.push(`[${tpl.id}] Duplicate options: ${JSON.stringify(item.opts)}`);
    }

    // Check interval [lo; hi] ordering whenever present
    const intervalRegex = /\[(-?\d+(?:\.\d+)?);\\;\s*(-?\d+(?:\.\d+)?)\]/g;
    for (const opt of item.opts) {
      let m;
      while ((m = intervalRegex.exec(opt)) !== null) {
        const lo = parseFloat(m[1]);
        const hi = parseFloat(m[2]);
        if (!(lo < hi)) {
          failures.push(`[${tpl.id}] Invalid interval bounds lo=${lo} >= hi=${hi} in ${opt}`);
        }
      }
    }
  }
}

const examA = StatsEngine.generarConjunto(10);
const examB = StatsEngine.generarConjunto(10);
const overlap = examA.filter((a) => examB.some((b) => b.q === a.q)).length;

console.log(`Checked ${totalChecked} generated problems across ${StatsEngine.TEMPLATES.length} templates.`);
console.log(`Sample examA vs examB exact question overlap: ${overlap}/10`);

if (failures.length > 0) {
  console.error(`FAILED with ${failures.length} issues. First 10:`);
  failures.slice(0, 10).forEach((f) => console.error(' -', f));
  process.exit(1);
} else {
  console.log('ALL 4,800 RANDOMIZED CONFIDENCE INTERVAL PROBLEMS PASSED VERIFICATION!');
}
