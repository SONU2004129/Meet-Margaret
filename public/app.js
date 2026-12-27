import {reset, state} from './state.js'
import {el, render, notice} from './ui.js'
import {initSpeechRecognition, stopSpeech, stopAudio, speakText} from './speech.js'
import {submit} from './conversation.js'
import {endSession, showFeedback} from './feedback.js'

el('chatForm').onsubmit = event => {
  event.preventDefault()
  submit(el('textInput').value)
}
for (const button of document.querySelectorAll('.demo-chip')) {
  button.onclick = () => submit(button.dataset.prompt)
}
el('toggleHints').onchange = render
el('muteBtn').onclick = () => {
  state.voiceEnabled = !state.voiceEnabled
  if (!state.voiceEnabled) stopAudio()
  render()
}
el('replayBtn').onclick = () => speakText(state.lastSpokenText, state.pausedForDistress)
el('resumeSimBtn').onclick = () => {
  if (state.phase !== 'paused') return
  stopAudio()
  state.phase = 'ready'
  state.pausedForDistress = false
  state.lastSpokenText = state.history.filter(m => m.role === 'margaret').at(-1).text
  render()
}
el('distressEndBtn').onclick = el('endSessionBtn').onclick = endSession
el('newSessionBtn').onclick = () => {
  stopSpeech()
  reset()
  notice('')
  showFeedback(null)
  el('textInput').value = ''
  delete el('turnCounter').dataset.count
  speakText(state.lastSpokenText)
}
initSpeechRecognition(submit)
render()
