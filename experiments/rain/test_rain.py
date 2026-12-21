"""Offline rainfall replay and optional public API check."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if os.uname().sysname == "Darwin" else [],
    )
    page = browser.new_page(viewport={"width":390,"height":844})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(Path("output/Rain/index.html").resolve().as_uri())
    page.click("#next")
    print(page.inner_text("#count"))
    assert "강수 1 /" in page.inner_text("#count")
    page.select_option("#station",page.evaluate("stations.find(s=>rows[index].values.get(s.id)>0).id"))
    expect(page.locator("#amount")).to_contain_text("0.2 mm")
    expect(page.locator('#common')).to_contain_text('공통 92곳 중 강수 0 → 1곳')
    expect(page.locator('#peaks')).to_contain_text('S81 +0.2 mm')
    page.screenshot(path="output/Rain/replay.jpg",full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#play")
    page.wait_for_function("index>10")
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("#play")).to_be_hidden()
    page.set_viewport_size({"width":1440,"height":900})
    page.select_option("#station","S108")
    if os.getenv("CHECK_PUBLIC")=="1":
        page.click("#live")
        expect(page.locator("#live")).to_be_enabled(timeout=15000)
        print(page.inner_text("#error"),page.inner_text("#status"),page.inner_text("#stamp"),page.inner_text("#amount"))
        assert page.evaluate("online")
        page.screenshot(path="output/Rain/api.jpg")
    page.route("https://api-open.data.gov.sg/**",lambda r:r.fulfill(status=429,headers={"Access-Control-Allow-Origin":"*"}))
    previous=page.inner_text("#stamp")
    page.click("#live")
    expect(page.locator("#error")).to_contain_text("한도")
    assert page.inner_text("#stamp")==previous
    page.click("#back")
    expect(page.locator("#status")).to_contain_text("저장")
    assert page.evaluate("rows.length===25 && rows.every(r=>r.values.size===92)")
    assert page.locator('#bars span').count()==25
    page.evaluate("""()=>{
      const data=structuredClone(archive.data)
      const r=data.readings[0]
      data.readings=[r]
      r.data=[{stationId:'S108',value:0},{stationId:'S108',value:0},
        {stationId:'S119',value:null},{stationId:'S234',value:-1},{stationId:'unknown',value:3}]
      window.fixture=data
      window.fakeTime=Date.now()
      Date.now=()=>fakeTime
      r.timestamp=new Date(fakeTime-900000).toISOString()
      load(data,true)
    }""")
    expect(page.locator('#amount')).to_contain_text('0.0 mm')
    expect(page.locator('#quality')).to_contain_text('1/92 · 1.1%')
    expect(page.locator('#missing')).to_contain_text('91곳')
    expect(page.locator('#status')).to_contain_text('실시간')
    page.select_option('#station','S119')
    expect(page.locator('#amount')).to_have_text('미수신')
    # Age the displayed observation without loading another response.
    page.evaluate("fakeTime+=1000")
    expect(page.locator('#status')).to_contain_text('현재 상태 미확인')
    expect(page.locator('#fresh')).to_contain_text('과거 관측값')
    page.evaluate("fakeTime+=600000;window.dispatchEvent(new Event('pageshow'))")
    expect(page.locator('#fresh')).to_contain_text('25분')
    page.evaluate("fakeTime-=600000;load(fixture,true)")
    expect(page.locator('#status')).to_contain_text('지연')
    page.evaluate("fixture.readings[0].data=[];load(fixture,true)")
    expect(page.locator('#notice')).to_contain_text('판단 불가')
    expect(page.locator('#quality')).to_contain_text('0/92 · 0.0%')
    page.evaluate("fakeTime-=1000000;load(fixture,true)")
    expect(page.locator('#status')).to_contain_text('미래')
    page.click('#back')
    expect(page.locator('#quality')).to_contain_text('92/92 · 100.0%')
    print("Network coverage, missing values, zero and timestamp boundaries passed")
    page.evaluate("""()=>{
      window.feed=(minute,values)=>{
        fixture.readings=[{timestamp:new Date(fakeTime+minute*60000).toISOString(),
          data:Object.entries(values).map(([stationId,value])=>({stationId,value}))}]
        load(fixture,true)
      }
      feed(-15,{S108:0,S119:12})
    }""")
    expect(page.locator('#common')).to_contain_text('기록 없음')
    page.evaluate('feed(-10,{S108:0,S234:0})')
    expect(page.locator('#network')).to_contain_text('진입 1 · 이탈 1 · 구성 변화로 강수 지점 -1곳')
    expect(page.locator('#peaks')).to_contain_text('변화 없음')
    page.evaluate('feed(-5,{S108:8,S234:0})')
    page.evaluate('feed(-5,{S108:8,S234:0})')
    expect(page.locator('#peaks')).to_contain_text('S108 +8.0 mm')
    page.evaluate('feed(0,{S108:0,S234:6})')
    expect(page.locator('#peaks')).to_contain_text('S234 +6.0 mm / S108 -8.0 mm')
    page.evaluate('feed(5,{S119:2})')
    expect(page.locator('#common')).to_contain_text('공통 관측소 없음')
    page.evaluate('feed(15,{S119:4})')
    expect(page.locator('#common')).to_contain_text('기록 없음')
    page.click('#back')
    page.set_viewport_size({"width":1440,"height":900})
    page.click('#next')
    page.click('#next')
    expect(page.locator('#peaks')).to_contain_text('S907 +0.2 mm / S81 -0.2 mm')
    for width, height in [(1440, 900), (390, 844)]:
        page.set_viewport_size({"width":width,"height":height})
        page.click("#rise")
        expect(page.locator("#station")).to_have_value("S907")
        expect(page.locator("#change")).to_contain_text("0.0 → 0.2 mm")
        first = page.evaluate("document.querySelector('#map').toDataURL()")
        page.focus("#fall")
        page.keyboard.press("Enter")
        expect(page.locator("#station")).to_have_value("S81")
        expect(page.locator("#fall")).to_have_attribute("aria-pressed","true")
        expect(page.locator("#change")).to_contain_text("0.2 → 0.0 mm")
        assert page.evaluate("document.querySelector('#map').toDataURL()") != first
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && ['rise','fall'].every(id=>document.getElementById(id).getBoundingClientRect().height>=44)")
        page.screenshot(path=f"output/Rain/peak-{width}.jpg",full_page=True)
    page.click("#prev")
    expect(page.locator("#fall")).to_be_hidden()
    page.click("#prev")
    expect(page.locator("#rise")).to_be_hidden()
    expect(page.locator("#change")).to_be_empty()
    print("Common stations, network changes and time gaps passed")
    for width, height in [(1440,900),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        page.click("#back")
        page.select_option("#station","S108")
        expect(page.locator("#stationPeak")).to_contain_text("강수 없음")
        expect(page.locator("#stationPeak")).to_be_disabled()
        page.click("#wetPeak")
        expect(page.locator("#count")).to_contain_text("강수 2 /")
        expect(page.locator("#station")).to_have_value("S108")
        page.select_option("#station","S81")
        page.focus("#stationPeak")
        page.keyboard.press("Enter")
        expect(page.locator("#stamp")).to_contain_text("22:30")
        expect(page.locator("#amount")).to_contain_text("0.2 mm")
        assert page.evaluate("!timer && index===7 && slider.value==='7' && document.documentElement.scrollWidth<=innerWidth")
        page.screenshot(path=f"output/Rain/time-{width}.jpg",full_page=True)
    page.evaluate("""()=>{
      const data=structuredClone(archive.data)
      data.readings.forEach(r=>r.data=[])
      load(data,false)
    }""")
    expect(page.locator("#stationPeak")).to_contain_text("미수신")
    expect(page.locator("#wetPeak")).to_be_disabled()
    page.evaluate("""()=>{
      const data=structuredClone(archive.data)
      data.readings.reverse().forEach((r,i)=>r.data=[{stationId:'S81',value:[1,3].includes(i)?2:0}])
      load(data,false)
    }""")
    for expected in [1,3,1]:
        page.click("#stationPeak")
        assert page.evaluate("index")==expected
    for width,height in [(390,844),(1440,900)]:
        page.set_viewport_size({"width":width,"height":height})
        page.click("#back")
        page.select_option("#station","S108")
        expect(page.locator("#peakCoverage")).to_contain_text("25/25")
        page.evaluate("""()=>{
          const data=structuredClone(archive.data)
          data.readings.splice(2,1)
          data.readings[0].data=data.readings[0].data.filter(p=>p.stationId!=='S108')
          window.incomplete=data
          load(data,false)
        }""")
        expect(page.locator("#peakCoverage")).to_contain_text("S108 유효 23/25 · 전 지점 수신 23/25")
        expect(page.locator("#stationPeak")).to_contain_text("수신값만 0")
        page.select_option("#station","S81")
        expect(page.locator("#peakCoverage")).to_contain_text("S81 유효 24/25")
        expect(page.locator("#stationPeak")).to_contain_text("관측 최대")
        page.click("#stationPeak")
        expect(page.locator("#stamp")).to_contain_text("22:30")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate("incomplete.readings.push(incomplete.readings[0]);load(incomplete,false)")
        expect(page.locator("#peakCoverage")).to_contain_text("시각 중복")
    print("Peak coverage and incomplete archives passed")
    for w,h in [(390,844),(1440,900)]:
        page.set_viewport_size({"width":w,"height":h})
        page.click("#back")
        page.click("#next")
        page.click("#next")
        page.locator("#trace").evaluate("el=>el.open=true")
        expect(page.locator("#traceRows button")).to_have_count(2)
        expect(page.locator("#traceRows")).to_contain_text("강수 종료")
        page.get_by_role("button",name="S907 · 강수 시작").press("Enter")
        expect(page.locator("#station")).to_have_value("S907")
        assert page.evaluate("!timer && document.documentElement.scrollWidth<=innerWidth")
        page.screenshot(path=f"output/Rain/trace-{w}.jpg",full_page=True)
    page.evaluate("""()=>{
        feed(-10,{S108:0,S119:0})
        feed(-5,{S108:-1,S234:0})
    }""")
    expect(page.locator("#traceRows")).to_contain_text("0.0 → 값 오류")
    expect(page.locator("#traceRows")).to_contain_text("0.0 → 미수신")
    expect(page.locator("#traceRows")).to_contain_text("미수신 → 0.0")
    page.evaluate("fixture.stations=fixture.stations.filter(s=>s.id!=='S234');feed(0,{S108:1})")
    expect(page.locator("#traceRows button:disabled")).to_contain_text("목록 제외")
    page.evaluate("feed(10,{S108:0})")
    expect(page.locator("#trace")).to_be_hidden()
    print("Station transition drill-down passed")
    for width,height in [(390,844),(1440,900)]:
        page.set_viewport_size({"width":width,"height":height})
        page.click("#back")
        page.select_option("#station","S81")
        page.click("#next")
        expect(page.locator("#sumRain")).to_contain_text("누적 0.2 mm")
        expect(page.locator("#rainTrend")).to_contain_text("0.2 mm 증가")
        expect(page.locator("#wetRun")).to_have_text("5분 강수 기록 · 1회 연속")
        for _ in range(3):
            page.click("#next")
        expect(page.locator("#rainTrend")).to_contain_text("0.2 mm 감소")
        page.select_option("#station","S108")
        expect(page.locator("#rainTrend")).to_contain_text("동일")
        page.screenshot(path=f"output/Rain/trend-{width}.jpg",full_page=True)
        expect(page.locator("#sumRain")).to_contain_text("누적 0.0 mm")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate("feed(-25,{S108:1})")
        expect(page.locator("#sumRain")).to_contain_text("1/6")
        page.evaluate("for(let i=-20;i<=0;i+=5)feed(i,{S108:1})")
        expect(page.locator("#sumRain")).to_contain_text("누적 6.0 mm")
        expect(page.locator("#wetRun")).to_contain_text("최소 6회 연속")
        page.evaluate("feed(0,{S108:2})")
        expect(page.locator("#sumRain")).to_contain_text("누적 7.0 mm")
        expect(page.locator("#rainTrend")).to_contain_text("1.0 mm 증가")
        page.evaluate("feed(10,{S108:0})")
        expect(page.locator("#rainTrend")).to_contain_text("비교 보류")
        expect(page.locator("#sumRain")).to_contain_text("보류 · 5/6")
        run = page.locator("#wetRun")
        expect(run).to_have_text("최근 5분 강수 없음")
        page.evaluate("feed(15,{S108:1});feed(20,{S108:2})")
        expect(run).to_have_text("5분 강수 기록 · 2회 연속")
        page.evaluate("feed(25,{S108:null})")
        expect(run).to_contain_text("연속 여부 보류")
        page.evaluate("feed(30,{S108:1})")
        expect(run).to_contain_text("최소 1회 연속 · 시작 미확인")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.click("#back")
        page.evaluate("slider.value=0;slider.dispatchEvent(new Event('input'))")
        expect(page.locator("#sumRain")).to_contain_text("1/6")
    print("Rolling rainfall checks passed")
    for width, height in [(390, 844), (1440, 900)]:
        page.set_viewport_size({"width": width, "height": height})
        page.click("#back")
        page.select_option("#station", "S108")
        page.locator("#nearby").evaluate("el => el.open = true")
        lines = page.locator("#neighbors div")
        assert [x.split()[0] for x in lines.all_text_contents()] == ["S119", "S214", "S234"]
        expect(lines.first).to_contain_text("1.9 km")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate("fixture.stations=archive.data.stations;feed(0,{S108:3,S119:0,S214:2,S127:8})")
        expect(page.locator("#nearby summary")).to_contain_text("유효 2곳 중 강수 1곳")
        pattern = page.locator("#pattern")
        expect(pattern).to_contain_text("인근 1곳에 강수 기록 · 일부 자료 부족")
        expect(lines.last).to_contain_text("미수신")
        page.evaluate("feed(5,{S108:1})")
        expect(page.locator("#nearby summary")).to_contain_text("비교 보류")
        expect(pattern).to_contain_text("비교 보류")
        for values, label in [
            ([2,0,0,0], "4곳 중 선택 지점만 강수 기록"),
            ([2,0,0,None], "인근 자료 부족 · 비교 보류"),
            ([0,0,0,0], "4곳 모두 0 mm"),
            ([0,1,0,0], "선택 지점 0 mm · 인근 강수 기록"),
            ([1,1,0,1], "선택 지점과 인근 2곳에 강수 기록"),
            ([None,1,1,1], "선택 지점 미수신 · 비교 보류"),
        ]:
            page.evaluate("v=>feed(10,{S108:v[0],S119:v[1],S214:v[2],S234:v[3]})", values)
            expect(pattern).to_have_text(label)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        from itertools import product
        for values in product((0, 1, None), repeat=4):
            totals = set()
            for assignment in product((0, 1), repeat=values.count(None)):
                replacements = iter(assignment)
                totals.add(sum(next(replacements) if v is None else v for v in values))
            low, high = min(totals), max(totals)
            expected = str(low) if low == high else f"{low}–{high}"
            outcomes = {n >= 2 for n in totals}
            verdict = ("2곳 이상 여부 미확정" if len(outcomes) > 1 else
                       "2곳 이상 강수 확인" if True in outcomes else "2곳 미만 확정")
            text = page.evaluate("""v=>{
              feed(10,{S108:v[0],S119:v[1],S214:v[2],S234:v[3]})
              return document.getElementById('wetBounds').textContent
            }""", values)
            assert text.startswith(f"4곳 중 강수 {expected}곳 · {verdict}"), (values, text)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.evaluate("fixture.stations=fixture.stations.filter(s=>s.id==='S108');feed(15,{S108:1})")
    expect(page.locator("#wetBounds")).to_contain_text("목록 부족")
    print("All 81 reporting combinations passed at both widths")
    for width, height in [(390, 844), (1440, 900)]:
        page.set_viewport_size({"width": width, "height": height})
        page.click("#back")
        page.select_option("#station", "S81")
        page.focus("#pinTime")
        page.keyboard.press("Enter")
        page.click("#next")
        page.click("#next")
        interval = page.locator("#interval")
        expect(interval).to_contain_text("0.0 → 0.0 mm/5분 · 상태 전환 2회 · 22:30 강수 / 22:35 무강수")
        page.select_option("#station", "S108")
        expect(interval).to_contain_text("상태 전환 0회")
        page.select_option("#station", "S81")
        page.click("#pinTime")
        expect(interval).to_be_empty()
        page.click("#pinTime")
        page.click("#prev")
        page.click("#prev")
        expect(interval).to_contain_text("기준 22:35 · S81 · 22:25 → 22:35")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate("rows[7].values.delete('S81');draw()")
        expect(interval).to_contain_text("비교 보류")
        page.evaluate("rows[7].values.set('S81',0.2);rows[7].time+=1000;draw()")
        expect(interval).to_contain_text("비교 보류")
        page.click("#back")
        expect(interval).to_be_empty()
    print("Pinned interval transitions passed")
    assert not errors, errors
    browser.close()
