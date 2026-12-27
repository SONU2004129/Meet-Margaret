import {moods,decisions} from '../public/contract.js'
export const maxBytes = 65536

function exact(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value,key))
}

export function valid(body) {
  if (!exact(body,['type','history'])) {
    if (!exact(body,['type','history','context']) || body.type !== 'conversation') return false
    const c = body.context
    if (!exact(c,['name','facts','alternative','topics','mood','consent','comfort','recent','concerns'])) return false
    const short = x => typeof x === 'string' && x.length <= 60
    const list = x => Array.isArray(x) && x.length <= 6 && x.every(short)
    if (!short(c.name) || !short(c.alternative) || !list(c.topics) || !list(c.recent) || !list(c.concerns)
        || !moods.includes(c.mood) || !decisions.includes(c.consent)
        || !Number.isInteger(c.comfort) || c.comfort < 0 || c.comfort > 100
        || !c.facts || Array.isArray(c.facts) || typeof c.facts !== 'object'
        || !Object.entries(c.facts).every(([k,v]) => ['tea','towel','privacy','music','safety'].includes(k)
          && ['mentioned','declined','promised','offered'].includes(v))) return false
  }
  const {type,history} = body
  return ['conversation','feedback'].includes(type)
    && Array.isArray(history) && history.length > 0 && history.length <= 40
    && history.every(m => exact(m,['role','text'])
      && ['student','margaret','supervisor'].includes(m.role)
      && typeof m.text === 'string' && m.text.length <= 1000 && m.text.trim())
    && (type !== 'conversation' || history.at(-1).role === 'student')
}

export async function readBody(request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const chunks = []
  let bytes = 0
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(5000)])
  const cancel = () => reader.cancel().catch(() => {})
  signal.addEventListener('abort', cancel)
  try {
    while (true) {
      signal.throwIfAborted()
      const {value,done} = await reader.read()
      signal.throwIfAborted()
      if (done) break
      bytes += value.length
      if (bytes > maxBytes) {
        cancel()
        throw new RangeError()
      }
      chunks.push(value)
    }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))
  } finally {
    signal.removeEventListener('abort',cancel)
    reader.releaseLock()
  }
}
