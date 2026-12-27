import {state, request} from './state.js'
import {stopSpeech} from './speech.js'
import {el, render, notice} from './ui.js'
import {localFeedbackFallback} from './fallback.js'

export function showFeedback(notes) {
  for (const field of ['Communication','Consent','Dignity','Strength','Improvement']) {
    const key = field[0].toLowerCase() + field.slice(1)
    el('fb'+field).textContent = notes?.[key] || 'Insufficient evidence'
  }
}

export async function endSession() {
  if (['feedback','ended'].includes(state.phase)) return
  const id = state.id
  state.revision++
  state.phase = 'feedback'
  stopSpeech()
  render()
  el('feedbackPanel').scrollIntoView({block:'nearest'})
  try {
    await request('feedback').catch(() => {
      if (state.id === id) notice('Server unavailable. Using local feedback.')
    })
    if (state.id !== id) return
    showFeedback(state.history.some(m => m.role === 'student') ? localFeedbackFallback() : null)
  } finally {
    if (state.id === id) {
      state.phase = 'ended'
      render()
    }
  }
}
