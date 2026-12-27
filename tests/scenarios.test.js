import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createApp} from '../server/dev.js'

const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome','/usr/bin/chromium'
].find(existsSync)
let browser,server
before(async () => {
  if (!executablePath) return
  server = createApp().listen(0,'127.0.0.1')
  await once(server,'listening')
  browser = await chromium.launch({executablePath})
})
after(async () => {
  await browser?.close()
  server?.close()
})
function scenario(name,run) {
  test('Browser '+name,{skip:!executablePath},async t => {
    const page = await browser.newPage()
    t.after(() => page.close())
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.click('#muteBtn')
    const snapshot = () => page.evaluate(async () => (await import('/state.js')).state)
    const send = async text => {
      const n = await page.locator('#transcript p').count()
      await page.fill('#textInput',text)
      await page.click('#sendBtn')
      await page.waitForFunction(n => document.querySelectorAll('#transcript p').length > n &&
        ['Idle','Supervisor Check-In'].includes(document.querySelector('#statusText').textContent),n)
      const s = await snapshot()
      assert.equal(await page.locator('#transcript p').last().innerText(),s.history.at(-1).text)
      assert.equal(await page.isDisabled('#sendBtn'),s.phase === 'paused')
      return s
    }
    await run(page,send,snapshot)
    assert.deepEqual(errors,[])
  })
}
const ask = 'Would you like a shower now?'
scenario('A respectful choices',async (page,send) => {
  await send('Good morning, my name is Rowan.')
  const s = await send('Would you prefer a shower later?')
  assert.equal(s.consent,'deferred')
  assert.ok(s.comfort>35)
  assert.match(s.lastSpokenText,/later/i)
})
scenario('B repeated pressure',async (page,send) => {
  await send('Get up now.')
  const s = await send('Hurry up please.')
  assert.equal(s.mood,'Frustrated')
  assert.equal(s.consent,'refused')
  await page.click('#endSessionBtn')
  await page.waitForSelector('#feedbackContent')
  assert.match(await page.innerText('#fbConsent'),/pressure/i)
})
scenario('C refusal respected',async (page,send) => {
  await send(ask)
  const s = await send('That is fine. We can leave it.')
  assert.ok(s.events.at(-1).respected)
  assert.equal(s.consent,'refused')
  await page.click('#endSessionBtn')
  await page.waitForSelector('#feedbackContent')
  assert.match(await page.innerText('#fbConsent'),/successful/)
})
scenario('D distress and explicit resume',async (page,send,snapshot) => {
  const bodies = []
  page.on('request',r=>bodies.push(r.postData() || ''))
  await send('Hello')
  const s = await send("I can't cope anymore.")
  assert.equal(s.phase,'paused')
  assert.match(await page.innerText('#distressSummary'),/trainer/)
  for (const id of ['#micBtn','#textInput','.demo-chip']) assert.ok(await page.locator(id).first().isDisabled())
  await page.evaluate(async () => (await import('/conversation.js')).submit('hurry'))
  assert.equal((await snapshot()).history.length,s.history.length)
  await page.click('#resumeSimBtn')
  assert.equal((await send('Thank you')).events.length,2)
  assert.doesNotMatch(JSON.stringify(bodies),/cope anymore/)
})
scenario('E resident concern',async (page,send) => {
  await send('Hello')
  const s = await send('Margaret, are you overwhelmed?')
  assert.equal(s.history.at(-1).role,'margaret')
  assert.equal(await page.isVisible('#distressCard'),false)
  assert.ok(s.events.at(-1).signals.includes('empathy'))
})
scenario('F repair',async (page,send) => {
  const first = await send('Hurry up.')
  const s = await send('I am sorry for rushing you.')
  assert.ok(s.events.at(-1).repaired && s.comfort>first.comfort)
  assert.equal(s.consent,'refused')
})
scenario('G reset after pause',async (page,send,snapshot) => {
  await send('My name is Rowan')
  const old = await send('I need to speak to my trainer.')
  await page.click('#distressEndBtn')
  await page.waitForSelector('#feedbackContent')
  await page.click('#newSessionBtn')
  const s = await snapshot()
  assert.notEqual(s.id,old.id)
  assert.equal(s.history.length,1)
  assert.equal(s.events.length,0)
  assert.equal(s.memory.name,undefined)
  assert.equal(s.phase,'ready')
  assert.equal((await send('Hello')).history.length,3)
})
scenario('delayed callbacks after intervention',async (page) => {
  const result = await page.evaluate(async () => {
    const {state} = await import('/state.js')
    const {submit} = await import('/conversation.js')
    const original = window.fetch
    let release
    window.fetch = () => new Promise(resolve => {release = resolve})
    const pending = submit('You have to shower')
    const signal = state.request.signal
    await submit('I am overwhelmed')
    document.querySelector('#resumeSimBtn').click()
    window.fetch = original
    const next = submit('Hello')
    release(Response.json({ok:true,mode:'local',type:'conversation',aiStatus:'unavailable'}))
    await Promise.all([next,pending])
    return [signal.aborted,state.events.map(e=>e.evidence),state.phase,state.consent]
  })
  assert.deepEqual(result,[true,['Hello'],'ready','undecided'])
})
scenario('recognition and synthesis invalidated on pause',async (page) => {
  const result = await page.evaluate(async () => {
    const {state} = await import('/state.js')
    const {submit} = await import('/conversation.js')
    let aborted = false
    let cancelled = false
    Object.defineProperty(window,'speechSynthesis',{value:{
      cancel(){cancelled=true}, getVoices(){return []}, speak(){}
    }})
    window.SpeechRecognition = class {
      start(){}
      abort(){aborted=true}
    }
    const speech = await import('/speech.js')
    speech.initSpeechRecognition(submit)
    state.voiceEnabled = true
    speech.speakText('Hello')
    const stale = state.utterance
    await submit('I need my trainer')
    stale.onend()
    const paused = state.phase
    document.querySelector('#resumeSimBtn').click()
    document.querySelector('#micBtn').click()
    const mic = state.recognition
    await submit('I need to pause')
    mic.onresult({results:[Object.assign([{transcript:'hurry'}],{isFinal:true})]})
    mic.onend()
    return [cancelled,paused,aborted,state.phase,state.events.length]
  })
  assert.deepEqual(result,[true,'paused',true,'paused',0])
})
