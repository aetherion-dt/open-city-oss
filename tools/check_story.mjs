import assert from 'node:assert/strict'
import {
  action,
  names,
  stages,
  story,
  topics,
  treeNote,
} from '../src/fieldStory.js'
import { copy, places } from '../src/homeCopy.js'
import { pick } from '../src/locale.js'

const languages = ['ko', 'en', 'ja']
const foreign = {
  ko: /[\u3040-\u30ff]/,
  en: /[\u3040-\u30ff\uac00-\ud7a3]/,
  ja: /[\uac00-\ud7a3]/,
}
const texts = (value) =>
  typeof value === 'string'
    ? [value]
    : value && typeof value === 'object'
      ? Object.values(value).flatMap(texts)
      : []
const own = (lang, list, where) => {
  for (const text of list) {
    assert.ok(text.trim(), where + ' has an empty text in ' + lang)
    assert.ok(!foreign[lang].test(text), `${where} ${lang}: ${text}`)
  }
}

// The first screen says the same things in all three languages.
for (const lang of languages) {
  assert.deepEqual(Object.keys(copy[lang]).sort(), Object.keys(copy.ko).sort())
  assert.deepEqual(Object.keys(places[lang]), Object.keys(places.ko))
  own(lang, texts(copy[lang]), 'home')
  own(lang, texts(places[lang]), 'place')
}
assert.equal(pick([null, 'ja-JP', 'ko-KR']), 'ja')
assert.equal(pick(['fr-FR', 'ko-KR']), 'ko')
assert.equal(pick(['fr-FR', '']), 'en')

// Made-up results with figures that appear nowhere else in the texts.
const facts = { date: '2026-07-15', total: 8019 }
const cases = {
  heat: [{ start: 611, end: 677, plus: 66, radius: 13 }, ['677', '66 m']],
  flood: [{ local: [77.7, 68.1], plus: 58, rain: 60 }, ['68.1', '9.6', '58']],
  bus: [
    {
      start: 1625,
      end: 622,
      plus: 377,
      minus: 1380,
      gain: [],
      loss: [1],
      lines: [{ ref: 'A7' }, { ref: 'B9' }],
    },
    ['622', '377', '1,380', '1,003'],
  ],
  crowd: [{ people: 2900, rates: [85, 43], minutes: 60 }, ['43']],
}
for (const lang of languages) {
  const t = (ko, en, ja) => ({ ko, en, ja })[lang]
  assert.equal(stages(t).length, 4)
  own(lang, stages(t), 'stage')
  own(lang, Object.values(names(t)), 'name')
  for (const topic of topics) {
    assert.ok(action(t, topic), topic)
    const [result, outcome] = cases[topic]
    for (const step of [0, 1, 2, 3])
      for (const after of [false, true]) {
        const told = story(t, topic, result, step, { ...facts, after })
        own(lang, texts(told), topic + step)
        assert.ok(told.title && (step === 3 || told.next), topic + step)
        // The label on the far side of the line appears with the change.
        const visible = texts({ ...told, sides: told.sides?.[0] ?? '' }).join()
        if (step < 2)
          for (const figure of outcome)
            assert.ok(
              !visible.includes(figure),
              `${topic} step ${step} already tells ${figure} (${lang})`,
            )
        if (step === 3) {
          assert.ok(told.bars.before.label && told.bars.after.label)
          assert.ok(
            outcome.some((figure) => told.title.includes(figure)),
            topic,
          )
        }
      }
  }
}
// Wherever the shade is measured, the map and the text say that trees are left out.
const tree = { ko: /나무 그늘.*제외/, en: /tree shade not counted/, ja: /木の陰は含まない/ }
for (const lang of languages) {
  const t = (ko, en, ja) => ({ ko, en, ja })[lang]
  for (const step of [0, 3]) {
    const told = story(t, 'heat', cases.heat[0], step, facts)
    assert.match(texts(told.legend).join(), tree[lang])
    assert.ok(told.note.endsWith(treeNote(t)))
  }
}
// Nothing gained or lost is stated as such, not as an improvement.
const en = (ko, en_) => en_
const none = { ...cases.heat[0], end: 611, plus: 0 }
assert.match(story(en, 'heat', none, 3, facts).title, /No additional/)
const same = { ...cases.bus[0], start: 700, end: 700, plus: 40, minus: 40 }
assert.match(story(en, 'bus', same, 3, facts).title, /unchanged/)

// The figures on one screen add up, also when every one of them is rounded.
const figures = (text) =>
  text.match(/[\d,.]+/g).map((n) => Number(n.replaceAll(',', '')))
const odd = { start: 14271.5, end: 14328.1, plus: 56.6, minus: 0, radius: 12 }
const heat = story(en, 'heat', odd, 3, facts)
const { before, after } = heat.bars
assert.equal(after.value - before.value, figures(heat.title)[0])
const swap = { start: 100.4, end: 90.6, plus: 20.4, minus: 30.2 }
const bus = story(en, 'bus', { ...cases.bus[0], ...swap }, 3, facts)
const [closer, farther] = figures(bus.copy)
assert.equal(bus.bars.before.value + closer - farther, bus.bars.after.value)
assert.equal(farther - closer, figures(bus.title)[0])
const rain = { local: [77.84, 69.55], plus: 0, rain: 90 }
const flood = story(en, 'flood', rain, 3, facts)
const [deep] = figures(flood.bars.before.label)
const [low] = figures(flood.bars.after.label)
assert.equal((deep - low).toFixed(1), figures(flood.title)[0].toFixed(1))
console.log(
  'PASS · three languages, no outcome before the change is made, sums add up',
)
