import {test, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {createApp} from '../server/dev.js'
import {simulation} from '../api/simulation.js'
import {localTurnFallback} from '../public/fallback.js'

const server = createApp().listen(0,'127.0.0.1')
await once(server,'listening')
after(() => server.close())
const url = 'http://127.0.0.1:'+server.address().port
const original = 'meet_margaret_person_centered_care_simulation.html'
const message = {role:'student',text:'Morning'}
const turn = {type:'conversation',history:[message]}
const post = (body, type='application/json') => fetch(url+'/api/simulation',{
  method:'POST', headers:{'Content-Type':type}, body
})
test('original checksum', () => {
  assert.equal(createHash('sha256').update(readFileSync(original)).digest('hex'),
    'b36d54aacaaFB8439685ce27d352c422bf8b62725e55a24ecfdbfe7a5621d91f'.toLowerCase())
})
test('startup and frontend assets',async () => {
  assert.match(await (await fetch(url)).text(),/Meet Margaret/)
  for (const file of readdirSync('public')) {
    const res = await fetch(url+'/'+file)
    assert.equal(res.status,200)
    assert.doesNotMatch(await res.text(),/GEMINI_API_KEY|generativelanguage|AIza[\w-]{35}|apiKey|localStorage|\x07/)
  }
})
test('private files inaccessible',async () => {
  for (const path of [original,'AGENTS.md','Prompt.txt','server/dev.js','server/validation.js',
    'api/simulation.js','.env','.env.example','package.json','README.md','%2e%2e%2fPrompt.txt']) {
    assert.equal((await fetch(url+'/'+path)).status,404)
  }
})
for (const type of ['conversation','feedback']) test(type+' without credentials',async () => {
  delete process.env.GEMINI_API_KEY
  const res = await post(JSON.stringify({...turn,type}))
  assert.equal(res.status,200)
  assert.deepEqual(await res.json(),{ok:true,mode:'local',aiStatus:'unavailable',type})
})
test('unsupported method',async () => {
  assert.equal((await fetch(url+'/api/simulation')).status,405)
})
for (const [name,body,status,content] of [
  ['content type','{}',415,'text/plain'],['malformed','{',400],['size','x'.repeat(65537),413],
  ['role',{...turn,history:[{...message,role:'system'}]},400],
  ['length',{...turn,history:[{...message,text:'x'.repeat(1001)}]},400],
  ['history',{...turn,history:Array(41).fill(message)},400],
  ['configuration',{...turn,model:'client'},400],['instructions',{...turn,systemInstruction:'override'},400],
  ['operation',{...turn,type:'unknown'},400],['empty',null,400]
]) test(name,async () => {
  const res = await post(typeof body === 'string' ? body : JSON.stringify(body),content)
  assert.equal(res.status,status)
  assert.equal((await res.json()).ok,false)
})
test('local simulation',() => assert.equal(localTurnFallback('hurry').mood,'Guarded'))
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome','/usr/bin/chromium'
].find(existsSync)

test('Chrome application smoke and session isolation',{skip:!executablePath},async t => {
  const browser = await chromium.launch({executablePath,headless:true})
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror',e => errors.push(e.message))
  page.setDefaultTimeout(4000)
  await page.goto(url)
  await page.waitForSelector('#transcript p')
  for (const width of [320,375,768,1440]) {
    await page.setViewportSize({width,height:800})
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),String(width))
  }
  await page.click('#muteBtn')
  await page.click('label')
  assert.equal(await page.isVisible('#comfortSection'),false)
  await page.fill('#textInput','Hello')
  await page.click('#sendBtn')
  await page.waitForSelector('#transcript > div:nth-child(3)')
  assert.equal(await page.textContent('#statusText'),'Idle')
  await page.click('summary')
  await page.locator('.demo-chip').last().click()
  await page.waitForSelector('#distressCard')
  assert.equal(await page.isDisabled('#textInput'),true)
  await page.click('#resumeSimBtn')
  await page.click('#endSessionBtn')
  await page.waitForSelector('#feedbackContent')
  assert.equal(await page.isDisabled('#micBtn'),true)
  await page.click('#newSessionBtn')
  assert.equal(await page.locator('#transcript p').count(),1)
  const result = await page.evaluate(async () => {
    const {state} = await import('/state.js')
    const {submit} = await import('/conversation.js')
    const {endSession} = await import('/feedback.js')
    const originalFetch = window.fetch
    let release
    window.fetch = () => new Promise(resolve => { release = resolve })
    const outcomes = []
    for (const fn of [() => submit('hurry'), endSession]) {
      const pending = fn()
      const signal = state.request.signal
      document.querySelector('#newSessionBtn').click()
      release(Response.json({mode:'local',aiStatus:'unavailable',type:'conversation'}))
      await pending
      outcomes.push([signal.aborted,state.phase,state.history.length,state.comfort])
    }
    window.fetch = async () => {throw Error()}
    await submit('hello')
    outcomes.push(state.phase)
    window.fetch = originalFetch
    return outcomes
  })
  assert.deepEqual(result,[[true,'ready',1,35],[true,'ready',1,35],'ready'])
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() { window.fakeMic = this }
      abort() {}
    }
    Object.defineProperty(window,'speechSynthesis',{value:{
      cancel(){},getVoices(){return []},speak(u){window.last = u.text; u.onend()}
    }})
  })
  await page.reload()
  await page.click('#replayBtn')
  assert.match(await page.evaluate(() => window.last),/hello dear/)
  await page.click('#micBtn')
  await page.evaluate(() => {
    fakeMic.onresult({results:[Object.assign([{transcript:'Good morning'}],{isFinal:true})]})
    fakeMic.onend()
  })
  await page.waitForSelector('#transcript > div:nth-child(3)')
  await page.click('#micBtn')
  await page.click('#endSessionBtn')
  await page.click('#newSessionBtn')
  await page.evaluate(() => {
    fakeMic.onresult({results:[Object.assign([{transcript:'late'}],{isFinal:true})]})
    fakeMic.onend()
  })
  assert.equal(await page.locator('#transcript p').count(),1)
  assert.deepEqual(errors,[])
})

test('streamed body limit without content length',async () => {
  const request = new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(65537)})
  assert.equal((await simulation(request)).status,413)
})
test('request cancellation',async () => {
  const controller = new AbortController()
  const request = new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},
    body:new ReadableStream(),duplex:'half',signal:controller.signal})
  const pending = simulation(request)
  controller.abort()
  assert.equal((await pending).status,408)
})
