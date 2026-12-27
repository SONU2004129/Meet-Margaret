import {state} from './state.js'
import {el, notice, render} from './ui.js'
function pickMargaretVoice(isSupervisor = false) {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  if (!voices.length) return null;
  const enVoices = voices.filter(v => v.lang.toLowerCase().startsWith("en"));
  const preferredNames = isSupervisor
    ? ["Google UK English Female", "Samantha", "Karen", "Aria", "Zira", "Moira"]
    : ["Google UK English Female", "Victoria", "Serena", "Martha", "Moira", "Samantha", "Tessa", "Zira"];

  for (const name of preferredNames) {
    const found = enVoices.find(v => v.name.toLowerCase().includes(name.toLowerCase()));
    if (found) return found;
  }
  return enVoices[0] || voices[0];
}
export function stopAudio() {
  state.utterance = null
  window.speechSynthesis?.cancel()
  if (state.phase === 'speaking') state.phase = 'ready'
}

export function stopSpeech() {
  const old = state.recognition
  state.recognition = null
  try { old?.abort() } catch { /* Already inactive */ }
  stopAudio()
  el('interimText').textContent = ''
}

export function speakText(text, isSupervisor = false) {
  stopAudio()
  state.lastSpokenText = text
  if (!state.voiceEnabled || !window.speechSynthesis) return render()
  try {
    const utter = new SpeechSynthesisUtterance(text)
    state.utterance = utter
    const voice = pickMargaretVoice(isSupervisor)
    if (voice) utter.voice = voice
    utter.rate = isSupervisor ? 0.96 : 0.89
    utter.pitch = isSupervisor ? 1 : 0.95
    if (!isSupervisor) state.phase = 'speaking'
    utter.onend = utter.onerror = () => {
      if (state.utterance !== utter) return
      state.utterance = null
      if (state.phase === 'speaking') state.phase = 'ready'
      render()
    }
    window.speechSynthesis.speak(utter)
  } catch {
    stopAudio()
    notice('Playback unavailable. Read the transcript below.')
  }
  render()
}

export function initSpeechRecognition(submit) {
  const Receiver = window.SpeechRecognition || window.webkitSpeechRecognition
  state.speechSupported = Boolean(Receiver)
  el('speechWarningBanner').classList.toggle('hidden', !!Receiver)
  el('micBtn').onclick = () => {
    if (!Receiver || !['ready','listening','speaking'].includes(state.phase)) return
    const fail = () => {
      state.recognition = null
      state.phase = 'ready'
      notice('Could not hear you. Check microphone permissions or type instead.')
      render()
    }
    try {
      if (state.recognition) return state.recognition.stop()
      stopAudio()
      notice('')
      const mic = state.recognition = new Receiver()
      state.phase = 'listening'
      el('interimText').textContent = 'Speak now'
      render()
      mic.lang = 'en-US'
      mic.interimResults = true
      mic.continuous = false
      let final = ''
      mic.onresult = event => {
        if (state.recognition !== mic) return
        const results = Array.from(event.results)
        final = results.filter(r => r.isFinal).map(r => r[0].transcript).join(' ')
        el('interimText').textContent = results.map(r => r[0].transcript).join(' ')
      }
      mic.onerror = () => { if (state.recognition === mic) fail() }
      mic.onend = () => {
        if (state.recognition !== mic) return
        state.recognition = null
        state.phase = 'ready'
        render()
        if (final.trim()) submit(final)
      }
      // Let ongoing playback drain before opening the microphone.
      if (window.speechSynthesis?.speaking) {
        setTimeout(() => {
          if (state.recognition !== mic) return
          if (window.speechSynthesis.speaking) return fail()
          try { mic.start() } catch { fail() }
        },200)
      } else mic.start()
    } catch { fail() }
  }
}
