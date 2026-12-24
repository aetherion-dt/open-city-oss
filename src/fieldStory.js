import { whole } from './impact.js'

// Words and figures of the four guided scenarios. A step only names what the
// visitor can already see: the outcome stays out of the first two steps.
export const count = (n) => Math.round(n).toLocaleString('en-US')
const one = (n) => n.toFixed(1)
export const topics = ['heat', 'flood', 'bus', 'crowd']
export const tones = {
  gold: '#ff9a3d',
  blue: '#3f9bff',
  shallow: '#2aa9d8',
  deep: '#0b55e0',
  mint: '#2be3ae',
  red: '#ff4d5e',
  dark: '#14324a',
  stop: '#ffffff',
}
export function names(t) {
  return {
    heat: t('폭염 · 그늘막 놓기', 'Heat · Add a canopy', '猛暑 · 日よけを置く'),
    flood: t(
      '폭우 · 빗물 저류조 놓기',
      'Heavy rain · Add a storage tank',
      '大雨 · 貯留槽を置く',
    ),
    bus: t(
      '버스 · 노선 바꾸기',
      'Bus · Switch a route',
      'バス · 路線を変える',
    ),
    crowd: t(
      '행사 · 입장 시간 나누기',
      'Event · Spread out arrivals',
      'イベント · 入場時間を分ける',
    ),
  }
}
// The part after the dot names the change itself.
export const action = (t, topic) => names(t)[topic].split(' · ')[1]
export const stages = (t) =>
  t(
    ['문제', '거리', '적용', '결과'],
    ['Problem', 'Street', 'Change', 'Result'],
    ['問題', '通り', '変更', '結果'],
  )
// The scene draws made-up trees in the parks; the shade figures leave them out.
export const treeNote = (t) =>
  t(
    '원래 있는 나무의 그늘은 넣지 않았고, 화면의 공원 나무는 예시로 그린 것입니다.',
    'Shade from existing trees is left out, and the park trees shown are illustrative.',
    '今ある木の陰は含まず、画面の公園の木は例として描いたものです。',
  )
function day(t, date) {
  const [, month, date_] = date.split('-').map(Number)
  return t(
    `${month}월 ${date_}일 오후 2시`,
    `2 pm on ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${date_}`,
    `${month}月${date_}日午後2時`,
  )
}
// Bars share one scale from zero, so their lengths can be compared directly.
const pair = (a, b, label) => ({
  before: { value: a, label: label(a) },
  after: { value: b, label: label(b) },
})
const metres = (n) => count(n) + ' m'
export function story(t, topic, r, step, { date, total, after = true }) {
  const shown = 'start' in r ? { ...r, ...whole(r) } : r
  return tell[topic](t, shown, step, { date, total, after })
}
const tell = {
  heat(t, r, step, { date, total }) {
    const legend = [
      [
        'gold',
        t(
          '햇볕이 드는 길 (나무 그늘 제외)',
          'Sunlit path (tree shade not counted)',
          '日なたの道（木の陰は含まない）',
        ),
      ],
      ['blue', t('그늘진 길', 'Shaded path', '日陰の道')],
    ]
    const note =
      t(
        '건물 그늘에, 그늘막 반경 안을 모두 그늘로 더한 모형입니다. 기온 변화는 계산하지 않습니다.',
        'The model adds everything inside the canopy radius to the building shade. It does not estimate temperature.',
        '建物の日陰に、日よけの半径内をすべて日陰として加えたモデルです。気温の変化は計算しません。',
      ) +
      ' ' +
      treeNote(t)
    if (step === 0)
      return {
        title: t(
          '한낮에 햇볕이 드는 길입니다',
          'These paths are in full sun at midday',
          '昼間に日が当たる道です',
        ),
        copy: t(
          `${day(t, date)}의 건물 그림자를 계산했습니다. 표시한 곳에 그늘막을 놓아 보겠습니다.`,
          `Building shadows calculated for ${day(t, date)}. We will add a canopy at the marked spot.`,
          `${day(t, date)}の建物の影を計算しました。印の場所に日よけを置いてみます。`,
        ),
        figure: [
          count(r.start) + ' m',
          t(
            `그늘진 길 · 조사한 ${count(total)} m 중`,
            `shaded, out of ${count(total)} m sampled`,
            `日陰の道 · 調べた${count(total)} mのうち`,
          ),
        ],
        legend,
        note: treeNote(t),
        pin: t('그늘막을 놓을 곳', 'Canopy goes here', '日よけを置く場所'),
        next: t('이 거리로 내려가기\u00a0→', 'Go down to the street\u00a0→', '通りへ下りる\u00a0→'),
      }
    if (step === 1)
      return {
        title: t(
          '그늘막을 놓기 전입니다',
          'Before the canopy',
          '日よけを置く前です',
        ),
        copy: t(
          '보도에 햇볕이 그대로 듭니다.',
          'The pavement is in full sun.',
          '歩道に日がそのまま当たります。',
        ),
        next: t('그늘막 놓기\u00a0→', 'Add the canopy\u00a0→', '日よけを置く\u00a0→'),
      }
    if (step === 2)
      return {
        title: t(
          `반경 ${r.radius} m에 그늘이 생겼습니다`,
          `Shade within ${r.radius} m`,
          `半径${r.radius} mに日陰ができました`,
        ),
        copy: t(
          '가운데 선을 좌우로 밀어 놓기 전과 후를 비교해 보세요.',
          'Slide the line left and right to compare before and after.',
          '中央の線を左右に動かして、置く前と後を比べてください。',
        ),
        next: t('지도에서 결과 보기\u00a0→', 'See the result on the map\u00a0→', '地図で結果を見る\u00a0→'),
      }
    return {
      title:
        r.plus > 0
          ? t(
              `그늘진 길이 ${count(r.plus)} m 늘었습니다`,
              `${count(r.plus)} m more of the walk is shaded`,
              `日陰の道が${count(r.plus)} m増えました`,
            )
          : t(
              '그늘진 길이 늘지 않았습니다',
              'No additional path is shaded',
              '日陰の道は増えませんでした',
            ),
      bars: pair(r.start, r.end, metres),
      legend: [
        ['mint', t('새로 그늘진 길', 'Newly shaded', '新しく日陰になった道')],
        ...legend,
      ],
      pin: t('그늘막', 'Canopy', '日よけ'),
      note,
    }
  },
  flood(t, r, step) {
    const [before, after] = r.local.map((n) => +one(n))
    const drop = before - after
    const legend = [
      ['shallow', t('물 10 cm 미만', 'Under 10 cm', '10 cm未満の水')],
      ['deep', t('10 cm 이상', '10 cm or more', '10 cm以上')],
    ]
    const sides = [before, after].map((n) => one(n) + ' cm')
    const note = t(
      '2시간 강우를 가정한 모형입니다. 침수 예보나 통행 판단에 쓸 수 없습니다.',
      'A model of a two-hour storm. Not a flood forecast or travel advice.',
      '2時間の雨を仮定したモデルです。浸水予報や通行の判断には使えません。',
    )
    if (step === 0)
      return {
        title: t(
          '비가 오면 물이 고이는 곳입니다',
          'This is where rain pools',
          '雨がたまる場所です',
        ),
        copy: t(
          `한 시간에 ${r.rain} mm씩 두 시간 내린 비를 계산했습니다. 표시한 곳에 저류조를 놓아 보겠습니다.`,
          `Calculated for ${r.rain} mm of rain an hour for two hours. We will add a tank at the marked spot.`,
          `1時間に${r.rain} mmの雨が2時間続く場合を計算しました。印の場所に貯留槽を置いてみます。`,
        ),
        figure: [
          one(before) + ' cm',
          t('표시한 곳의 가장 깊은 물', 'deepest water at the marked spot', '印の場所の最大の水深'),
        ],
        legend,
        pin: t('저류조를 놓을 곳', 'Tank goes here', '貯留槽を置く場所'),
        next: t('이 거리로 내려가기\u00a0→', 'Go down to the street\u00a0→', '通りへ下りる\u00a0→'),
      }
    if (step === 1)
      return {
        title: t(
          `물이 ${one(before)} cm까지 찹니다`,
          `Water rises to ${one(before)} cm`,
          `水は${one(before)} cmまで上がります`,
        ),
        copy: t(
          '비가 내린 두 시간 동안 가장 높았던 물입니다. 눈금 한 칸은 10 cm입니다.',
          'The highest level during the two hours of rain. Each band on the gauge is 10 cm.',
          '雨が降った2時間でいちばん高い水位です。目盛り1つは10 cmです。',
        ),
        sides,
        next: t('저류조 놓기\u00a0→', 'Add the tank\u00a0→', '貯留槽を置く\u00a0→'),
      }
    if (step === 2)
      return {
        title: t(
          `물 높이가 ${one(after)} cm가 되었습니다`,
          `The water now reaches ${one(after)} cm`,
          `水の高さは${one(after)} cmになりました`,
        ),
        copy: t(
          '빗물 500 m³를 담는 저류조입니다. 눈금자의 노란 띠가 놓기 전 물 높이입니다. 가운데 선을 밀어 비교해 보세요.',
          'The tank holds 500 m³ of rain. The yellow ring on the gauge marks the earlier level. Slide the line to compare.',
          '雨水500 m³をためる貯留槽です。目盛りの黄色い輪が置く前の水位です。中央の線を動かして比べてください。',
        ),
        sides,
        next: t('지도에서 결과 보기\u00a0→', 'See the result on the map\u00a0→', '地図で結果を見る\u00a0→'),
      }
    return {
      title: t(
        `가장 깊은 물이 ${one(drop)} cm 낮아졌습니다`,
        `The deepest water is ${one(drop)} cm lower`,
        `最大の水深が${one(drop)} cm下がりました`,
      ),
      copy:
        r.plus > 0
          ? t(
              `10 cm 아래로 내려간 길이 ${count(r.plus)} m 생겼습니다.`,
              `${count(r.plus)} m of path dropped below 10 cm.`,
              `10 cm未満に下がった道が${count(r.plus)} mできました。`,
            )
          : t(
              '10 cm 아래로 내려간 길은 없습니다.',
              'No path dropped below 10 cm.',
              '10 cm未満に下がった道はありません。',
            ),
      bars: pair(before, after, (n) => one(n) + ' cm'),
      legend:
        r.plus > 0
          ? [
              ['mint', t('10 cm 아래로 내려간 길', 'Dropped below 10 cm', '10 cm未満になった道')],
              ...legend,
            ]
          : legend,
      pin: t('저류조', 'Tank', '貯留槽'),
      note,
    }
  },
  bus(t, r, step, { after }) {
    const [a, b] = r.lines.map((l) => l.ref)
    const near = !!r.gain.length
    const change = r.end - r.start
    const sides = [a, b].map((n) => t(`${n}번`, `Route ${n}`, `${n}系統`))
    const note = t(
      '노선 하나만 직선거리로 비교합니다. 배차 간격과 환승은 넣지 않았습니다.',
      'One route compared by straight-line distance. Frequency and transfers are left out.',
      '1路線だけを直線距離で比べます。運行間隔と乗り換えは含みません。',
    )
    if (step === 0)
      return {
        title: t(
          `${a}번 버스 정류장과 가까운 길입니다`,
          `These paths are near a stop on route ${a}`,
          `${a}系統のバス停に近い道です`,
        ),
        copy: t(
          `정류장에서 150 m 안에 있는 길을 표시했습니다. 이 버스가 ${b}번 노선으로 다닌다면 어떻게 될까요?`,
          `Paths within 150 m of a stop are marked. What if this bus ran along route ${b} instead?`,
          `バス停から150 m以内の道を示しました。このバスが${b}系統の道を走るとどうなるでしょうか。`,
        ),
        figure: [
          count(r.start) + ' m',
          t('정류장 150 m 안의 길', 'of path within 150 m of a stop', 'バス停から150 m以内の道'),
        ],
        legend: [
          ['blue', t('정류장과 가까운 길', 'Path near a stop', 'バス停に近い道')],
          ['dark', t('지금 노선', 'Current route', '今の路線')],
          ['stop', t('정류장', 'Stop', 'バス停')],
        ],
        pin: t('살펴볼 거리', 'Street to visit', '見に行く通り'),
        next: t('이 거리로 내려가기\u00a0→', 'Go down to the street\u00a0→', '通りへ下りる\u00a0→'),
      }
    if (step === 1)
      return {
        title: near
          ? t(
              '지금은 정류장이 먼 거리입니다',
              'No stop is near this street yet',
              '今はバス停が遠い通りです',
            )
          : t(
              '지금은 정류장이 가까운 거리입니다',
              'A stop is close to this street now',
              '今はバス停が近い通りです',
            ),
        copy: near
          ? t(
              `${a}번 정류장에서 150 m보다 떨어져 있습니다.`,
              `It is more than 150 m from any stop on route ${a}.`,
              `${a}系統のバス停から150 mより離れています。`,
            )
          : t(
              `${a}번 정류장에서 150 m 안에 있습니다.`,
              `It is within 150 m of a stop on route ${a}.`,
              `${a}系統のバス停から150 m以内です。`,
            ),
        sides,
        next: t(`${b}번 노선으로 바꾸기\u00a0→`, `Switch to route ${b}\u00a0→`, `${b}系統に変える\u00a0→`),
      }
    if (step === 2)
      return {
        title: near
          ? t(
              '정류장이 가까워졌습니다',
              'A stop is now close by',
              'バス停が近くなりました',
            )
          : t(
              '정류장이 멀어졌습니다',
              'The stop is now farther away',
              'バス停が遠くなりました',
            ),
        copy: t(
          `${b}번 노선의 정류장을 따라갑니다. 가운데 선을 밀어 바꾸기 전과 후를 비교해 보세요.`,
          `The bus now follows the stops of route ${b}. Slide the line to compare before and after.`,
          `${b}系統のバス停を回ります。中央の線を動かして前後を比べてください。`,
        ),
        sides,
        next: t('지도에서 결과 보기\u00a0→', 'See the result on the map\u00a0→', '地図で結果を見る\u00a0→'),
      }
    return {
      title:
        Math.round(change) === 0
          ? t(
              '정류장과 가까운 길의 길이는 그대로입니다',
              'The length of path near a stop is unchanged',
              'バス停に近い道の長さは変わりません',
            )
          : change > 0
            ? t(
                `정류장과 가까운 길이 ${count(change)} m 늘었습니다`,
                `${count(change)} m more path is near a stop`,
                `バス停に近い道が${count(change)} m増えました`,
              )
            : t(
                `정류장과 가까운 길이 ${count(-change)} m 줄었습니다`,
                `${count(-change)} m less path is near a stop`,
                `バス停に近い道が${count(-change)} m減りました`,
              ),
      copy: t(
        `가까워진 길 ${count(r.plus)} m, 멀어진 길 ${count(r.minus)} m입니다.`,
        `${count(r.plus)} m came closer and ${count(r.minus)} m moved away.`,
        `近くなった道 ${count(r.plus)} m、遠くなった道 ${count(r.minus)} m`,
      ),
      bars: pair(r.start, r.end, metres),
      legend: after
        ? [
            ['mint', t('가까워진 길', 'Closer', '近くなった道')],
            ['red', t('멀어진 길', 'Farther', '遠くなった道')],
            ['blue', t('그대로 가까운 길', 'Still near', '近いままの道')],
          ]
        : [['blue', t('정류장과 가까운 길', 'Path near a stop', 'バス停に近い道')]],
      pin: t('다녀온 거리', 'Street you visited', '見てきた通り'),
      note,
    }
  },
  crowd(t, r, step, { after }) {
    const [a, b] = r.rates.map((n) => (n === null ? '—' : count(n)))
    const people = count(r.people)
    const rate = (n) => t(`1분에 ${n}명`, `${n} a minute`, `1分に${n}人`)
    const legend = [
      [
        after ? 'mint' : 'gold',
        t('선이 굵을수록 붐비는 길', 'Thicker line, busier path', '線が太いほど混む道'),
      ],
    ]
    const note = t(
      '교통 거점마다 같은 수가 출발해 가장 짧은 길로 걷는다고 가정했습니다. 실제 밀집도나 안전 기준이 아닙니다.',
      'Assumes equal numbers from each stop, walking the shortest way. Not a density or safety estimate.',
      '各バス停や駅から同じ人数が最短の道を歩くと仮定しました。実際の密集度や安全基準ではありません。',
    )
    if (step === 0)
      return {
        title: t(
          `${people}명이 30분 안에 모이는 길입니다`,
          `${people} people arrive within 30 minutes`,
          `${people}人が30分で集まる道です`,
        ),
        copy: t(
          '정류장과 역에서 행사장까지 걷는 길입니다. 선이 굵을수록 많은 사람이 지나갑니다.',
          'The walk from stops and stations to the venue. More people pass where the line is thicker.',
          'バス停や駅から会場まで歩く道です。線が太いほど多くの人が通ります。',
        ),
        figure: [
          rate(a),
          t('가장 붐비는 길', 'on the busiest path', 'いちばん混む道'),
        ],
        legend,
        pin: t('가장 붐비는 길', 'Busiest path', 'いちばん混む道'),
        next: t('이 거리로 내려가기\u00a0→', 'Go down to the street\u00a0→', '通りへ下りる\u00a0→'),
      }
    if (step === 1)
      return {
        title: t(
          `이 길로 1분에 ${a}명이 지나갑니다`,
          `${a} people a minute pass here`,
          `この道を1分に${a}人が通ります`,
        ),
        copy: t(
          `${people}명이 모두 30분 안에 도착할 때입니다.`,
          `When all ${people} people arrive within 30 minutes.`,
          `${people}人全員が30分以内に着く場合です。`,
        ),
        sides: [rate(a), rate(b)],
        next: t('입장 시간 나누기\u00a0→', 'Spread out arrivals\u00a0→', '入場時間を分ける\u00a0→'),
      }
    if (step === 2)
      return {
        title: t(
          `도착 시간을 ${r.minutes}분으로 늘렸습니다`,
          `Arrivals now spread over ${r.minutes} minutes`,
          `到着時間を${r.minutes}分に広げました`,
        ),
        copy: t(
          `전체 인원은 ${people}명 그대로입니다. 가운데 선을 밀어 비교해 보세요.`,
          `Still ${people} people in total. Slide the line to compare.`,
          `全体の人数は${people}人のままです。中央の線を動かして比べてください。`,
        ),
        sides: [rate(a), rate(b)],
        next: t('지도에서 결과 보기\u00a0→', 'See the result on the map\u00a0→', '地図で結果を見る\u00a0→'),
      }
    return {
      title: t(
        `가장 붐비는 길이 1분에 ${b}명으로 줄었습니다`,
        `The busiest path drops to ${b} people a minute`,
        `いちばん混む道が1分に${b}人まで減りました`,
      ),
      copy: t(
        `${people}명은 그대로이고 도착 시간만 나누었습니다.`,
        `Still ${people} people, arriving over a longer time.`,
        `人数は${people}人のまま、到着時間だけを分けました。`,
      ),
      bars: pair(r.rates[0] ?? 0, r.rates[1] ?? 0, (n) => rate(count(n))),
      legend,
      pin: rate(after ? b : a),
      note,
    }
  },
}
