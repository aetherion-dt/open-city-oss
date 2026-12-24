export function forecastRows(data, now = Date.now()) {
  const stamp = Date.parse(data.properties.meta.updated_at)
  if (!Number.isFinite(stamp) || Math.abs(now - stamp) > 12 * 3600000)
    throw Error('stale')
  const rows = data.properties.timeseries
    .map((r) => ({
      time: Date.parse(r.time),
      temp: r.data.instant.details.air_temperature,
      rain: r.data.next_1_hours?.details?.precipitation_amount,
    }))
    .filter(
      (r) =>
        Number.isFinite(r.temp) &&
        r.time > now - 3600000 &&
        r.time <= now + 24 * 3600000,
    )
  if (!rows.length || Math.abs(rows[0].time - now) > 3600000) throw Error('gap')
  return { stamp, rows }
}
export function mountForecast(box, region, t, apply) {
  const url =
    'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' +
    Number(region.lat.toFixed(4)) +
    '&lon=' +
    Number(region.lon.toFixed(4))
  const format = (time, opts) =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: region.zone, ...opts }).format(
      new Date(time),
    )
  const day = (time) =>
    format(time, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const clock = (time) => format(time, { hour: '2-digit', minute: '2-digit' })
  box.innerHTML = `<button id="fcLoad">${t('현재·24시간 기온 예보 불러오기', 'Load hourly forecast · next 24 h', '現在と24時間の気温予報を読み込む')}</button><div id="fcData" role="status"></div><small>${t('조회 시 지역 중심 좌표와 IP가 전송됩니다.', 'Request shares district center and IP.', '読み込むと、地域の中心座標とIPアドレスが送信されます。')} <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · ${t('현지 시각 변환', 'Local time conversion', '現地時刻に換算')}</small>`
  const button = box.querySelector('button'),
    out = box.querySelector('#fcData')
  button.onclick = async () => {
    button.disabled = true
    out.textContent = t('예보 요청 중…', 'Loading…', '予報を取得中…')
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(12000),
        credentials: 'omit',
      })
      if (!res.ok) throw Error('forecast')
      const { stamp, rows } = forecastRows(await res.json())
      out.textContent =
        t('모델 예보 · 발표 ', 'Forecast issued ', 'モデル予報・発表 ') +
        day(stamp) +
        ' ' +
        clock(stamp)
      const strip = document.createElement('div')
      strip.className = 'fcStrip'
      for (const [i, row] of rows.entries()) {
        const b = document.createElement('button')
        b.textContent =
          (i === 0 ? t('현재 ', 'Now ', '現在 ') : '') +
          clock(row.time) +
          ' · ' +
          row.temp +
          '°C' +
          (Number.isFinite(row.rain) ? ' · ' + row.rain + ' mm' : '')
        b.onclick = () => {
          apply(day(row.time), Number(clock(row.time).split(':')[0]))
          for (const el of strip.children)
            el.setAttribute('aria-pressed', el === b)
        }
        strip.append(b)
      }
      out.append(
        strip,
        document.createTextNode(
          t(
            '시간을 눌러 태양 시각 적용 · 강수는 다음 1시간',
            'Choose solar time · rain for next hour',
            '時刻を押すと太陽の位置に反映・降水は次の1時間',
          ),
        ),
      )
    } catch {
      out.textContent = t(
        '최신 예보를 확인할 수 없습니다. 모의 분석은 계속 사용할 수 있습니다.',
        'No recent forecast available. Simulation remains available.',
        '最新の予報を確認できません。模擬分析はそのまま使えます。',
      )
    } finally {
      button.disabled = false
    }
  }
}
