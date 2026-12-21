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
    page.evaluate("fakeTime+=1000;load(fixture,true)")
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
    assert not errors, errors
    browser.close()
