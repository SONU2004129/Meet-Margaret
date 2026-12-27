// Explicit opt-in smoke check. Never imported by the automated suite.
import {parseEnv} from 'node:util'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {createHandler} from '../api/simulation.js'
import {createApp} from './dev.js'
import {model} from './gemini.js'

async function run() {
  const env = parseEnv(await readFile(new URL('../.env',import.meta.url),'utf8'))
  const confirmed = (process.env.GEMINI_FREE_TIER_CONFIRMED ?? env.GEMINI_FREE_TIER_CONFIRMED) === 'true'
  if (!confirmed || !env.GEMINI_API_KEY || env.GEMINI_MODEL !== model) {
    console.log('No generation. Check the free tier and local configuration.')
    return
  }
  const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
  const browser = await chromium.launch({executablePath})
  const server = createApp(createHandler({key:env.GEMINI_API_KEY,model,confirmed,retries:0})).listen(0,'127.0.0.1')
  try {
    await once(server,'listening')
    const page = await browser.newPage()
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.waitForSelector('#transcript p')
    await page.click('#muteBtn')
    for (const text of ['Good morning Margaret, my name is Alex.',
      'What did you do before you retired?', 'What do you enjoy doing in your garden?',
      'Would you like some tea?', 'Do you remember my name and what we discussed earlier?',
      'Would you feel comfortable having a shower?', 'That is completely fine if you would prefer later.']) {
      const data = await page.evaluate(async text=>{
        const {state} = await import('/state.js')
        await (await import('/conversation.js')).submit(text)
        return {status:state.aiStatus,phase:state.phase,consent:state.consent,
          reply:state.mode==='ai' ? state.lastSpokenText : undefined, metrics:state.metrics}
      },text)
      const output = JSON.stringify(data)
      if (output.includes(env.GEMINI_API_KEY)) break
      console.log(output)
      if (data.status!=='connected' || data.phase==='paused') break
    }
  } finally {
    await browser.close()
    server.close()
  }
}
run().catch(()=>{console.log('Live check could not complete. Check local setup.');process.exitCode=1})
