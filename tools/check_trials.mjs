import assert from 'node:assert/strict'
import { cost, place, trial, recommend } from '../src/trials.js'
const tree = { type: 'trees', x: 0, z: 0 },
  tank = { type: 'tank', x: 50, z: 0, k: 0 }
assert.equal(cost([tree, tank]), 40)
assert.equal(place([tree], tank, -1, 39), 'budget')
assert.equal(place([tree], tree, -1, 40), 'overlap')
assert.deepEqual(place([tree], tank, 0, 30), [tank])
const a = { x: 0, z: 0, id: 1, edges: [] },
  c = { x: 8, z: 0, id: 2, edges: [] }
const points = [
  { x: 3, z: 0, m: 4 },
  { x: 7, z: 0, m: 4 },
]
a.edges.push({ to: c, m: 8, samples: points })
c.edges.push({ to: a, m: 8, samples: points })
const input = {
  points,
  shadows: [false, true],
  b: {
    cells: [{ k: 0, h: 0, water: false, neighbors: [], x: 50, z: 0 }],
    index: () => 0,
    area: 100,
  },
  weather: { rateMMh: 60, hours: 1, thresholdM: 0.1 },
  data: {
    slot: { count: 50 },
    baseline: {
      tree: new Map([[c, { m: 8 }]]),
      a: { node: a, gap: 0 },
      limit: 15,
      results: [{ node: c, m: 8, p: { kind: 'transit' } }],
    },
  },
}
const base = trial(input, [])
assert.equal(base.sun, 4)
assert.equal(base.burden, 4)
assert.equal(trial(input, [tree]).burden, 0)
assert.equal(recommend(input, base, 'trees', 10).length, 1)
assert.equal(recommend(input, base, 'shade', 10), 'budget')
input.weather.thresholdM = 0.02
const wet = trial(input, [])
assert.equal(wet.water, 8)
assert.equal(wet.burden, null)
const dry = trial(input, recommend(input, wet, 'tank', 30))
assert.equal(dry.water, 0)
assert.equal(dry.flow.entries, 1)

import { access, rank, project, restore } from '../src/districtReview.js'
assert.equal(access(points, base)[3].public, null)
assert.equal(rank(input, base, 40, 100, true)[0].type, 'trees')
assert.deepEqual(rank(input, base, 0, 50, true), [])
const fixture = project(input, [base, trial(input, [tank]), base], 60, 0)
assert.equal(restore(fixture, () => input).plans[1].cost, 30)
for (const bad of [
  { version: 2 },
  { id: 'other' },
  { budget: 999 },
  { preset: -1 },
  { plans: [[tank, tank], []] },
  { plans: [[{ ...tank, x: 20 }], []] },
  { plans: [[{ ...tank, type: 'constructor' }], []] },
]) {
  assert.throws(() => restore({ ...fixture, ...bad }, () => input))
}

import { neighborhood, tally } from '../src/districtLinks.js'
const stops = [
  { code: 'bus_stop', x: 0, z: 0 },
  { kind: 'public', x: 0, z: 150 },
  { kind: 'shop', x: 20, z: 0 },
]
assert.equal(neighborhood(stops, 149).connected.length, 0)
assert.equal(neighborhood(stops, 150).connected.length, 1)
const response = {
  project: fixture,
  choice: 'B',
  sunWeight: 10,
  id: 'a'.repeat(32),
}
const result = tally(
  [
    response,
    response,
    { ...response, id: undefined, choice: 'A', sunWeight: 90 },
    { ...response, project: {} },
    { ...response, choice: 'prototype' },
    null,
  ].map((r) => JSON.stringify(r)),
  fixture,
)
assert.deepEqual(result, {
  n: 2,
  votes: { A: 1, B: 1, neither: 0 },
  sun: 50,
  duplicates: 1,
  rejected: 3,
  legacy: 1,
})

import { activity, busRoutes } from '../src/dayCycle.js'
const walk = {
  ...input.data.baseline,
  tree: new Map([
    [c, { m: 8, next: a }],
    [a, { m: 0 }],
  ]),
}
assert.equal(activity(8, 3000, walk).crowd, 0)
assert.equal(activity(13, 3000, walk).phase, 1)
assert.equal(activity(18, 3000, walk).rate, 100)
assert.equal(activity(22, 500, walk).phase, 3)
assert.equal(activity(22, 500, { results: [], tree: new Map() }).rate, null)
const line = {
  mode: 'bus',
  segments: [
    [0, 0, 1, 0],
    [5, 0, 6, 0],
  ],
  stops: ['a'],
}
const routes = busRoutes({
  lines: { line, train: { ...line, mode: 'rail' } },
  stops: { a: { x: 0, z: 0 } },
})
assert.equal(routes.length, 1)
assert.equal(routes[0].paths.length, 2)

import { changes, projectStop, impactModel } from '../src/impact.js'
const delta = changes(
  points,
  (q) => q === points[0],
  (q) => q === points[1],
)
assert.equal(delta.plus, 4)
assert.equal(delta.minus, 4)
assert.equal(delta.end, delta.start)
assert.deepEqual(projectStop({ x: 7, z: 4 }, [[0, 0, 5, 0]]), { x: 5, z: 0 })
const stopsForImpact = [{ code: 'bus_stop', x: 0, z: 0 }]
const testSites = [
  { x: 10, z: 0, m: 4, segment: 0 },
  { x: 300, z: 0, m: 3, segment: 1 },
]
const experiment = impactModel({
  points: testSites,
  places: stopsForImpact,
  source: {
    paths: [
      [8, 0, 12, 0],
      [298, 0, 301, 0],
    ],
    links: [
      [1, 2],
      [3, 4],
    ],
  },
  shadows: [true, false],
  data: { lines: { bus: { mode: 'bus', segments: [[0, 0, 301, 0]] } } },
  width: 800,
})
assert.equal(experiment.test(0, testSites[1]).end, 7)
assert.equal(experiment.test(1, testSites[1]).minus, 4)
assert.equal(experiment.test(3, testSites[1]).plus, 3)

import { portfolio, validate } from '../src/portfolio.js'
const config = {
  ...input,
  id: 'test',
  width: 800,
  points: testSites,
  shadows: [false, false],
}
const run = portfolio(config, experiment)
const lamp = { x: 10, z: 0, mode: 5 },
  canopy = { ...lamp, mode: 3 }
const moved = { mode: 1, old: 0, x: 300, z: 0 }
const combined = run([lamp, canopy, moved])
assert.equal(combined.gain, 7)
assert.equal(combined.multi, 4)
assert.equal(combined.mixed, 4)
assert.equal(combined.loss, 4)
assert.equal(
  combined.rows.reduce((n, r) => n + r.cost, 0),
  40,
)
assert.equal(run([lamp, { ...lamp, x: 15 }]).multi, 0)
const bundle = {
  version: 1,
  id: 'test',
  budget: 60,
  sites: [lamp, canopy, moved],
}
assert.deepEqual(validate(config, experiment, bundle), bundle)
for (const invalid of [
  { id: 'elsewhere' },
  { budget: 20 },
  { sites: [lamp, lamp] },
  { sites: [{ ...lamp, x: 600 }] },
  { sites: [moved, { ...moved, x: 100 }] },
])
  assert.throws(() => validate(config, experiment, { ...bundle, ...invalid }))

import {
  comparePaths,
  lengthOf,
  selectSites,
  gaps,
} from '../src/alternatives.js'
const risk = gaps(config, experiment, run([]))
assert.equal(risk.risk.get(testSites[1]).n, 3)
const pool = [
  { site: lamp, points: testSites, depthCredit: 0 },
  { site: canopy, points: [testSites[0]], depthCredit: 0 },
  { site: { mode: 4, x: 50, z: 0 }, points: [], depthCredit: 1 },
]
assert.deepEqual(selectSites(pool, 0, 60, combined.rows, risk.risk), [lamp])
assert.deepEqual(
  selectSites(pool, 2, 60, combined.rows, risk.risk).map((s) => s.mode),
  [4, 3],
)
assert.deepEqual(selectSites(pool, 1, 5, combined.rows, risk.risk), [])
assert.deepEqual(comparePaths(run([lamp]), combined).map(lengthOf), [0, 4, 3])

import { fieldModel, routeChoices } from '../src/fieldModel.js'
const fieldData = {
  stops: testSites,
  lines: [0, 1].map((i) => ({
    mode: 'bus',
    ref: String(i),
    stops: [i],
    segments: [[0, 0, 301, 0]],
  })),
  baseline: {
    tree: new Map([
      [a, { next: c }],
      [c, {}],
    ]),
    results: [{ p: { kind: 'transit' }, node: a }],
  },
}
const [swap] = routeChoices({ data: fieldData, points: testSites })
assert.deepEqual([swap.start, swap.end, swap.plus, swap.minus], [4, 3, 3, 4])
const arrivals = fieldModel({ data: fieldData }, 'crowd', (s) => s)
assert.deepEqual(arrivals.test(0).rates, [100, 50])
assert.deepEqual(arrivals.test(2).rates, [100, 25])

import { junction, traffic } from '../src/streetProfile.js'
const roads = [
  [9, [-10, 0, 0, 0, 10, 0]],
  [5, [0, 0, 0, 9]],
]
const intersection = junction(roads, { x: 2, z: 0 })
assert.equal(intersection.width, 9)
assert.equal(intersection.branch, 5)
assert.equal(intersection.distance, 2)
assert.equal(junction(roads.slice(0, 1), { x: 0, z: 0 }), null)
for (let cycle = 0; cycle < 3; cycle++) {
  const t = 16 * cycle
  assert.equal(traffic(t).travel, cycle * 24)
  assert.equal(traffic(t + 2).walk, true)
  assert.equal(traffic(t + 10).walk, false)
  assert.equal(traffic(t + 2).travel, traffic(t + 10).travel)
  assert.equal(traffic(t + 6).phase, 0.5)
}

import { placeStreet, streetOutcome, spent } from '../src/streetPlan.js'
const exampleBays = [4, 1, 3, 0]
assert.equal(spent(exampleBays), 38)
assert.equal(placeStreet(exampleBays, 3, 1, 40), 'budget')
assert.equal(placeStreet(exampleBays, 3, 4, 60), 'stop')
assert.deepEqual(placeStreet(exampleBays, 1, 0, 40), [4, 0, 3, 0])
assert.equal(streetOutcome(32, exampleBays, 0).walk, 4)
assert.equal(streetOutcome(32, exampleBays, 0).shade, 4)
assert.equal(streetOutcome(32, exampleBays, 0).gap, 20)
assert.equal(streetOutcome(32, exampleBays, 2).narrow, 1)
assert.equal(streetOutcome(32, exampleBays, 0).narrow, 0)
assert.equal(streetOutcome(12, [1, 2, 1, 2], 2).sun, 0)

import {
  blockEdit,
  coverage,
  impact,
  streetPick,
  response as readVote,
  priorities,
} from '../src/blockPlan.js'
import { samplePaths as walkSamples } from '../src/access.js'
{
  const paths = [
    [0, 0, 40, 0],
    [200, 0, 208, 0],
  ]
  const data = {
    id: 'sel',
    source: { paths },
    places: [],
    points: walkSamples(paths, [], 500, () => false),
    shadows: [true],
  }
  const base = coverage(data)
  const a = { ...streetPick(data, { x: 8, z: 2 }, 3), type: 2 }
  const b = { ...a, x: 12 }
  assert.equal(a.f, 0.2)
  assert.equal(blockEdit([a], { ...a, x: 10 }), 'overlap')
  assert.equal(blockEdit([a], b).length, 2)
  const result = impact(base, [a, b], a)
  assert.equal(result.local.total, 40)
  assert.equal(result.district.total, 48)
  assert.equal(result.local.gain[0], 16)
  const file = {
    id: 'sample-01',
    district: 'sel',
    format: 'open-city-voice-1',
    votes: [{ kind: 0, segment: 0, f: 0.2 }],
  }
  const ballot = readVote(data, file)
  assert.equal(readVote(data, { ...file, district: 'tyo' }), null)
  assert.equal(
    readVote(data, { ...file, votes: [{ kind: 0, segment: 0, f: 2 }] }),
    null,
  )
  assert.equal(priorities([ballot], base, [a])[0].gain, 0)
}
