import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const src = readFileSync(new URL("../js/screens/rankings/rankings.js", import.meta.url), "utf8");
const list = Array.from({ length: 11 }, (_, i) => ({
  added: i + 1,
  title: String(i),
  art: 7,
  story: 7,
  characters: 7,
  world: 7,
}));
const ctx = {
  window: {},
  list,
  localStorage: { getItem() {}, setItem() {} },
  $: () => null,
  avg: () => 7,
  addEventListener() {},
  shareData() {},
};
vm.runInNewContext(
  readFileSync(new URL("../js/core/library-merge.js", import.meta.url), "utf8") + src,
  ctx,
);
const arena = ctx.window.ARENA;
function replay(varied, outcome = "A") {
  const log = list
    .slice(1)
    .map((_, i) => ({
      timestamp: i + 1,
      aId: "a1",
      bId: "a" + (varied ? i + 2 : 2),
      pillar: "art",
      outcome,
      strength: "win",
    }));
  arena.import({ eloVersion: 2, log });
  const score = arena.eloOf(list[0]);
  if (outcome !== "SKIP") {
    const steps = arena.race(list);
    assert.equal(steps.at(-1)[1][0][1], score);
    assert.equal(arena.eloOf(list[0]), score);
  }
  return score;
}
const same = replay(false),
  many = replay(true);
console.log({ same, many });
assert.ok(many > same && same > 1500);
assert.equal(replay(false), same);
assert.equal(replay(true, "DRAW"), 1500);
assert.equal(replay(true, "SKIP"), 1500);
assert.equal(replay(true, "B"), 3000 - many);
