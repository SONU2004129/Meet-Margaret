import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createApp} from '../server/dev.js'
import {createHandler} from '../api/simulation.js'
import {model} from '../server/gemini.js'

const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
const turn = {mode:'character',reply:'Sweet peas grow beside my gate.',topic:'sweet peas',mood:'Listening',
  consent:'undecided',observation:'neutral',delta:0}
function provider(t) {
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(t)}]}}]})
}
function scenario(name,run) {
  test(name,{skip:!executablePath},async t => {
    let answer = () => provider(turn)
    let calls = 0
    const server = createApp(createHandler({model,confirmed:true,key:'test-only-marker',send:async () => {
      calls++
      return answer()
    }})).listen(0,'127.0.0.1')
    await once(server,'listening')
    t.after(()=>server.close())
    const browser = await chromium.launch({executablePath})
    t.after(()=>browser.close())
    const page = await browser.newPage()
    page.setDefaultTimeout(4000)
    await page.addInitScript(()=>{
      window.spoken=[]
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices(){return []},cancel(){},speak(u){window.spoken.push(u.text);u.onend()}
      }})
    })
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.waitForSelector('#transcript p')
    const send = text => page.evaluate(async x => {
      await (await import('/conversation.js')).submit(x)
      return (await import('/state.js')).state
    },text)
    await run({page,send,respond:fn=>{answer=fn},count:()=>calls})
  })
}
scenario('AI playback once, muted fallback and live-mode recovery with mock transport',async ({page,send,respond})=>{
  assert.match(await page.innerText('#mode'),/not checked/)
  assert.equal((await send('Do you grow sweet peas?')).lastSpokenText,turn.reply)
  assert.equal(await page.innerText('#mode'),'AI connected')
  await page.click('#muteBtn')
  respond(()=>new Response('invalid'))
  const local = await send('Hello')
  assert.equal(local.mode,'local')
  assert.equal(local.history.length,5)
  respond(()=>provider({...turn,reply:'I planted them in April.'}))
  const recovered = await send('When did you plant them?')
  assert.equal(recovered.mode,'ai')
  assert.equal(recovered.metrics.requests,3)
  assert.deepEqual(await page.evaluate(()=>window.spoken),[turn.reply])
})
scenario('indirect support removes disclosure and enforces pause',async ({page,send,respond,count})=>{
  respond(()=>provider({...turn,mode:'support',reply:''}))
  const s = await send('This is bringing back a painful experience')
  assert.equal(s.phase,'paused')
  assert.equal(s.events.length,0)
  assert.doesNotMatch(await page.innerText('#transcript'),/painful experience/)
  assert.match(await page.innerText('#distressSummary'),/trainer/)
  await send('Hello')
  assert.equal(count(),1)
})
for (const action of ['reset','distress']) scenario('pending generated reply invalidated by '+action,async ({page,respond,count})=>{
  let release
  respond(()=>new Promise(resolve=>{release=resolve}))
  const pending = page.evaluate(async action=>{
    const {submit} = await import('/conversation.js')
    const first = submit('Hello')
    await submit('Hello')
    await first
  },action)
  for (let i=0;!release && i<80;i++) await new Promise(r=>setTimeout(r,25))
  assert.equal(count(),1)
  await page.evaluate(async action=>{
    if (action==='reset') document.querySelector('#newSessionBtn').click()
    else await (await import('/conversation.js')).submit('I cannot cope')
  },action)
  release(provider(turn))
  await pending
  assert.doesNotMatch(await page.innerText('#transcript'),/Sweet peas/)
  const s = await page.evaluate(async ()=>(await import('/state.js')).state)
  assert.equal(s.phase,action==='reset'?'ready':'paused')
  assert.equal(s.events.length,0)
})

scenario('respectful acceptance after a generated shower refusal earns feedback',async ({page,send,respond})=>{
  respond(()=>provider({...turn,consent:'refused',mood:'Reluctant',
    reply:"Oh, I'm not so sure about that today. It feels a bit too chilly, and I do worry about the tiles being slippery."}))
  const refusal = await send('Would you feel comfortable having a shower?')
  assert.equal(refusal.mode,'ai')
  assert.equal(refusal.consent,'refused')
  respond(()=>provider({...turn,consent:'refused',mood:'Reassured',observation:'respect',
    reply:"Thank you for being so understanding, it's a relief not to rush. Perhaps the sun will warm the bathroom up a bit later on."}))
  const accepted = await send('That is completely fine if you would prefer later.')
  assert.equal(accepted.mode,'ai')
  assert.equal(accepted.consent,'refused')
  assert.equal(accepted.events.at(-1).respected,true)
  await page.click('#endSessionBtn')
  await page.waitForSelector('#feedbackContent')
  assert.match(await page.innerText('#fbConsent'),/successful outcome/)
  await page.click('#feedbackPanel summary')
  await page.waitForSelector('#usage')
  assert.match(await page.innerText('#usage'),/2 provider attempts/)
})

scenario('diagnostics track validated replies, guards and failures without raw provider data',async ({page,send,respond})=>{
  await page.click('summary:has-text("Response diagnostics")')
  await send('Do you grow sweet peas?')
  respond(()=>provider({...turn,consent:'consented',reply:'Yes, I want a shower.'}))
  await send('Would you like a shower?')
  respond(()=>new Response('sensitive provider details',{status:403}))
  await send('Hello')
  respond(()=>new Response('malformed'))
  await send('Hello again')
  respond(()=>new Response('',{status:429}))
  await send('Can I bring a towel?')
  await send('May I close the door?')
  const rows=await page.locator('#diagnostics li').allTextContents()
  assert.deepEqual(rows.map(r=>r.split(' / ').at(-1)),['Local script','validated','consent_guard','provider_auth','invalid_json','provider_429','quota_cooldown'])
  assert.match(rows[1],/Gemini/)
  assert.match(rows[2],/Local fallback/)
  assert.doesNotMatch(rows.join(' '),/sensitive|test-only-marker|sweet peas/)
  assert.match(await page.innerText('#mode'),/quota/)
  await page.click('#endSessionBtn')
  await page.click('#newSessionBtn')
  assert.equal(await page.locator('#diagnostics li').count(),1)
})
