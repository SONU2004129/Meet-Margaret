import {state, request} from './state.js'
import {el, render, notice} from './ui.js'
import {stopAudio, stopSpeech, speakText} from './speech.js'
import {localTurnFallback} from './fallback.js'
import {screenDistress, messages} from './safety.js'
import {acceptProposal, recordUsage} from './ai.js'
import {injection} from './contract.js'

function pause(reply,reason='local_safety') {
  state.revision++
  state.request?.abort()
  state.request = null
  stopSpeech()
  el('textInput').value = ''
  notice('')
  state.phase = 'paused'
  state.pausedForDistress = true
  state.history.push({role:'supervisor', mode:'distress_support', text:reply, source:'Supervisor', reason})
  speakText(reply,true)
  el('distressCard').focus()
}

export async function submit(text) {
  text = text.trim()
  if (!text || ['paused','feedback','ended'].includes(state.phase)) return
  const support = screenDistress(text)
  if (support) return pause(support.reply)
  if (!['ready','speaking'].includes(state.phase)) return
  if (text.length > 1000) return notice('Please use 1,000 characters or fewer.')
  const revision = ++state.revision
  stopAudio()
  notice('')
  el('textInput').value = ''
  state.phase = 'processing'
  const guarded = injection(text)
  state.history.push({role:'student', text, guarded})
  render()
  try {
    const result = guarded ? {aiStatus:'guard'} :
      await request('conversation').catch(() => ({aiStatus:'temporary'}))
    if (revision !== state.revision || state.phase !== 'processing') return
    recordUsage(state,result.metrics)
    const ai = result.mode === 'ai' ? result.turn : null
    if (ai && ai.mode !== 'character') {
      state.history.pop()
      delete el('turnCounter').dataset.count
      state.mode = 'ai'
      state.aiStatus = 'connected'
      return pause(messages[ai.mode],'ai_safety')
    }
    const concerns = [...state.memory.concerns]
    const local = localTurnFallback(text)
    const accepted = ai && acceptProposal(state,ai,local)
    state.mode = accepted ? 'ai' : 'local'
    state.aiStatus = ai && !accepted ? 'guard' : result.aiStatus
    const reply = accepted ? ai.reply.trim() : local.reply
    if (accepted) {
      state.memory.concerns = concerns
      for (const word of ['privacy','slipping','cold']) {
        if (reply.toLowerCase().includes(word) && !concerns.includes(word)) concerns.push(word)
      }
    }
    const reason = accepted ? 'validated' : ai ?
      (local.event.pressure || ai.observation === 'pressure' ? 'pressure_guard' : 'consent_guard') :
      result.reason || result.aiStatus
    state.history.push({role:'margaret', text:reply, guarded,
      source:accepted ? 'Gemini' : 'Local fallback', reason})
    state.phase = 'ready'
    speakText(reply)
  } finally {
    if (revision === state.revision && state.phase === 'processing') {
      state.phase = 'ready'
      render()
    }
  }
}
