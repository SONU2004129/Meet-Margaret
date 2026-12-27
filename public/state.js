import {contextFor} from './ai.js'
import {validTurn} from './contract.js'
const INITIAL_GREETING = "Oh, hello dear... Did you come to take me somewhere? I'm quite comfortable right here in my chair, and it feels a bit chilly today.";
export const state = {id:0, voiceEnabled:true, speechSupported:false}
export function reset() {
  const previous = state.request
  Object.assign(state, {
    id:state.id+1, revision:(state.revision || 0)+1,
    metrics:{requests:0,input:0,output:0,thinking:0,unmeasured:0,latencies:[],equivalentUSD:0},
    events:[], memory:{topics:[],facts:{}, variants:{}, concerns:['cold'], pressure:0}, phase:'ready', mode:'local', aiStatus:'pending',
    consent:'undecided', request:null, recognition:null, utterance:null,
    history:[{role:'margaret', text:INITIAL_GREETING}],
    comfort:35, mood:'Reluctant', pausedForDistress:false,
    trainerCue:'Introduce yourself warmly, acknowledge her feelings, and offer a small choice.',
    lastSpokenText:INITIAL_GREETING
  })
  previous?.abort()
}
reset()

export async function request(type) {
  const controller = new AbortController()
  state.request?.abort()
  state.request = controller
  const timer = setTimeout(() => controller.abort(), 15500)
  try {
    const history = state.history.filter(m => m.role !== 'supervisor' && !m.guarded).slice(-40).map(({role,text}) => ({role,text}))
    const response = await fetch('/api/simulation', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({type, history, context:type === 'conversation' ? contextFor(state) : undefined}), signal:controller.signal
    })
    const result = await response.json()
    if (!response.ok || result?.ok !== true || result.type !== type ||
        !(result.mode === 'local' && ['unavailable','temporary','invalid','quota','guard','limit','duplicate','timeout'].includes(result.aiStatus) ||
          result.mode === 'ai' && result.aiStatus === 'connected' && validTurn(result.turn)))
      throw new Error('Unexpected simulation response')
    return result
  } finally {
    clearTimeout(timer)
    if (state.request === controller) state.request = null
  }
}
