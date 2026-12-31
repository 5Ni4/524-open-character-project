const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Run the actual browser scripts without fetching X posts or relying on random test outcomes.
const context = vm.createContext({});
for (const file of ["site/app.js", "site/works/posts.js"]) {
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const { items, pickCommunity } = vm.runInContext("GalleryPosts", context);
const eligible = [...items.values()].filter(item => !/^(524party|524_party|r5ni4)$/i.test(item.handle) && !item.link_only);
const homepage = fs.readFileSync("site/index.html", "utf8");
const previews = [...homepage.matchAll(/class="pick" href="\/works\/\?post=(\d+)"[^>]*>\s*<div class="pick-print"><img [^>]*src="([^"]+)"/g)];
assert.equal(previews.length, 3);
for (const [, id, image] of previews) {
  assert(eligible.includes(items.get(id)), id);
  assert.equal(items.get(id).preview_image, image);
}

// Put every eligible work in the first slot once and check the following reload.
vm.runInContext("Math.random = () => draw", context);
for (const [index, item] of eligible.entries()) {
  context.draw = (index + 0.5) / eligible.length;
  const picks = pickCommunity();
  assert.equal(picks[0].id, item.id);
  const previous = picks.map(post => post.id);
  const next = pickCommunity(previous);
  for (const group of [picks, next]) {
    assert.equal(group.length, 3);
    assert.equal(new Set(group.map(post => post.handle.toLowerCase())).size, 3);
    assert(group.every(post => eligible.includes(post)));
  }
  assert(next.every(post => !previous.includes(post.id)));
}
assert(eligible.length > 0);
console.log(`Verified all ${eligible.length} community picks and repeat visits.`);
