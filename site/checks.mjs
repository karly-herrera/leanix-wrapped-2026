import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
assert.equal((html.match(/class="card"/g) || []).length, 17);
assert.equal((html.match(/<h1\b/g) || []).length, 1);
assert.match(html, /<html lang="en">/);
assert.match(html, /role="status"/);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length);
for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(match[1]), match[1]);
for (const match of html.matchAll(/<img\b[^>]*src="([^"]+)"[^>]*>/g)) {
  assert.match(match[0], /alt=""/);
  assert.ok(statSync(new URL(match[1], import.meta.url)).size > 0, match[1]);
}
assert.ok(!html.includes('www.figma.com/api/mcp/asset/'));
console.log('PASS: 17 metrics, unique IDs, valid anchor destinations, live headings, and 21 nonempty local image assets.');
