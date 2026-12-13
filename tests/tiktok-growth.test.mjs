import test from "node:test";
import assert from "node:assert/strict";
import {
  createGrowthState,
  sanitizeGrowthState,
  calculateInteractionRate,
  compareWeeklyReports,
  parseVideoCsv,
  buildVideosCsv,
  renderTikTokGrowth
} from "../tiktok-growth.js";

test("growth workspace is scoped to the requested TikTok account", () => {
  const state = createGrowthState();
  assert.equal(state.handle, "@antenehe_");
  assert.deepEqual(state.weeklyReports, []);
  assert.deepEqual(state.videos, []);
  assert.deepEqual(state.plans, []);
});

test("interaction rate uses views as denominator and guards zero views", () => {
  assert.equal(calculateInteractionRate({ views: 200, likes: 20, comments: 2, shares: 4 }), 13);
  assert.equal(calculateInteractionRate({ views: 0, likes: 99, comments: 5, shares: 4 }), null);
});

test("weekly comparison preserves negative net follower changes", () => {
  const comparison = compareWeeklyReports(
    { views: 300, likes: 30, comments: 3, shares: 4, profileViews: 20, netFollowers: -5, videos: 2 },
    { views: 200, likes: 20, comments: 2, shares: 2, profileViews: 15, netFollowers: 2, videos: 1 }
  );
  assert.equal(comparison.views.delta, 100);
  assert.equal(comparison.netFollowers.current, -5);
  assert.equal(comparison.netFollowers.delta, -7);
  assert.equal(comparison.interactions.current, 37);
});

test("CSV import/export round-trips quoted captions and numeric metrics", () => {
  const input = [{
    date: "2026-12-10",
    caption: 'He said, "remember life".\nThink about it.',
    url: "https://www.tiktok.com/@antenehe_/video/123",
    duration: 24,
    views: 500,
    likes: 52,
    comments: 4,
    shares: 8,
    followersGained: 3
  }];
  const csv = buildVideosCsv(input);
  const output = parseVideoCsv(csv);
  assert.equal(output.length, 1);
  assert.equal(output[0].caption, input[0].caption);
  assert.equal(output[0].views, 500);
  assert.equal(output[0].followersGained, 3);
});

test("CSV import rejects missing required columns", () => {
  assert.throws(() => parseVideoCsv("caption,likes\nhello,2"), /requires date, caption and views/i);
});

test("sanitizer fixes account scope and excludes invalid or oversized records", () => {
  const state = sanitizeGrowthState({
    handle: "@someone_else",
    weeklyReports: [{ weekEnd: "2026-02-31", views: 4 }, { weekEnd: "not-a-date", views: 7 }],
    videos: [{ date: "2026-12-10", caption: "<script>alert(1)</script>", views: -20 }],
    plans: [{ date: "2026-12-10", hook: "hook", pillar: "unknown", format: "unknown", status: "approved" }]
  });
  assert.equal(state.handle, "@antenehe_");
  assert.equal(state.weeklyReports.length, 0);
  assert.equal(state.videos[0].views, 0);
  assert.equal(state.plans[0].pillar, "existence");
  assert.equal(state.plans[0].status, "planned");
});

test("dashboard escapes imported video captions instead of rendering executable markup", () => {
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => JSON.stringify({
      version: 1, handle: "@antenehe_",
      weeklyReports: [],
      videos: [{ date: "2026-12-10", caption: '<img src=x onerror=alert(1)>', views: 10, likes: 1 }],
      plans: []
    })
  };
  try {
    const html = renderTikTokGrowth("en");
    assert.ok(html.includes("&lt;img"));
    assert.ok(!html.includes("<img src=x"));
    assert.ok(html.includes("@antenehe_"));
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
