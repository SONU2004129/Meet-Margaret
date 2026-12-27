import {valid, readBody, maxBytes} from '../server/validation.js'
import {generate, model} from '../server/gemini.js'
import {screenDistress} from '../public/safety.js'
import {injection} from '../public/contract.js'
import {createHash} from 'node:crypto'

function reply(status, data, headers = {}) {
  return Response.json({ok:status === 200, ...data}, {
    status, headers:{'Cache-Control':'no-store', ...headers}
  })
}

export function createHandler(config = {}) {
  const active = new Set()
  let recent = []
  let cooldown = 0
  return async function simulation(request) {
    if (request.method !== 'POST') return reply(405,{error:'method'},{Allow:'POST'})
    if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403,{error:'origin'})
    const media = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if (media !== 'application/json') return reply(415,{error:'content_type'})
    if (Number(request.headers.get('content-length')) > maxBytes) return reply(413,{error:'size'})
    try {
      const body = await readBody(request)
      if (!valid(body)) return reply(400,{error:'payload'})
      const {type,history} = body
      const local = (aiStatus='unavailable',reason) => reply(200,{type,mode:'local',aiStatus,reason})
      const latest = history.at(-1).text
      const key = config.key ?? process.env.GEMINI_API_KEY
      const selected = config.model ?? process.env.GEMINI_MODEL
      const confirmed = config.confirmed ?? (process.env.GEMINI_FREE_TIER_CONFIRMED === 'true')
      if (type !== 'conversation' || !key || !confirmed || selected !== model) return local()
      if (screenDistress(latest) || injection(latest)) return local('guard')
      const id = createHash('sha256').update(JSON.stringify(history)).digest('hex')
      if (active.has(id)) return local('duplicate')
      const now = Date.now()
      recent = recent.filter(t => now-t < 60000)
      if (now < cooldown) return local('quota','quota_cooldown')
      if (recent.length >= 12 || active.size >= 3) return local('limit',active.size >= 3 ? 'concurrency_limit' : 'app_rate_limit')
      recent.push(now)
      active.add(id)
      try {
        const response = await generate(body,request.signal,{...config,key})
        if (response.aiStatus === 'quota') cooldown = Date.now()+60000
        return reply(200,{type,...response})
      } finally {
        active.delete(id)
      }
    } catch (error) {
      if (error instanceof RangeError) return reply(413,{error:'size'})
      if (['AbortError','TimeoutError'].includes(error.name)) return reply(408,{error:'timeout'})
      return reply(400,{error:'invalid_request'})
    }
  }
}
export const simulation = createHandler(process.env.NODE_TEST_CONTEXT ? {confirmed:false} : {})
export default {fetch:simulation}
