import {state} from './state.js'
export const el = id => document.getElementById(id)
export const notice = text => { el('notice').textContent = text }
// DOM References
const transcriptEl = document.getElementById("transcript");
const turnCounterEl = document.getElementById("turnCounter");
const micBtn = document.getElementById("micBtn");
const textInput = document.getElementById("textInput");
const sendBtn = document.getElementById("sendBtn");
const interimBox = document.getElementById("interimBox");
const statusPill = document.getElementById("statusPill");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const avatarRing = document.getElementById("avatarRing");
const avatarMouth = document.getElementById("avatarMouth");
const moodBadge = document.getElementById("moodBadge");
const comfortBar = document.getElementById("comfortBar");
const comfortValue = document.getElementById("comfortValue");
const comfortSection = document.getElementById("comfortSection");
const trainerCueBox = document.getElementById("trainerCueBox");
const toggleHints = document.getElementById("toggleHints");
const iconSoundOn = document.getElementById("iconSoundOn");
const iconSoundOff = document.getElementById("iconSoundOff");
const muteText = document.getElementById("muteText");
const replayBtn = document.getElementById("replayBtn");
const distressCard = document.getElementById("distressCard");
const distressSummary = document.getElementById("distressSummary");
const endSessionBtn = document.getElementById("endSessionBtn");
const feedbackPanel = document.getElementById("feedbackPanel");
const feedbackLoading = document.getElementById("feedbackLoading");
const feedbackContent = document.getElementById("feedbackContent");
const finalComfortScore = document.getElementById("finalComfortScore");
function setStatus(mode) {
  avatarRing.classList.add("hidden");
  micBtn.classList.remove("mic-listening", "bg-rose-600", "hover:bg-rose-700");
  micBtn.classList.add("bg-sage-600", "hover:bg-sage-700");

  if (mode === "listening") {
    statusPill.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-sage-50 text-sage-700";
    statusDot.className = "w-1.5 h-1.5 rounded-full bg-sage-600 animate-pulse";
    statusText.textContent = "Listening...";
    micBtn.classList.remove("bg-sage-600", "hover:bg-sage-700");
    micBtn.classList.add("mic-listening", "bg-rose-600", "hover:bg-rose-700");
  } else if (mode === "thinking") {
    statusPill.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600";
    statusDot.className = "w-1.5 h-1.5 rounded-full bg-slate-500 animate-pulse";
    statusText.textContent = "Thinking...";
  } else if (mode === "speaking") {
    statusPill.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700";
    statusDot.className = "w-1.5 h-1.5 rounded-full bg-emerald-500";
    statusText.textContent = "Speaking";
    avatarRing.classList.remove("hidden");
  } else if (mode === "distress") {
    statusPill.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-caution-100 text-caution-700";
    statusDot.className = "w-1.5 h-1.5 rounded-full bg-caution-600";
    statusText.textContent = "Supervisor Check-In";
  } else {
    statusPill.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600";
    statusDot.className = "w-1.5 h-1.5 rounded-full bg-slate-400";
    statusText.textContent = "Idle";
  }
}

function updateMargaretUI() {
  const showHints = toggleHints.checked;
  moodBadge.classList.toggle("hidden", !showHints);
  comfortSection.classList.toggle("hidden", !showHints);
  trainerCueBox.classList.toggle("hidden", !showHints);

  moodBadge.textContent = `Mood: ${state.mood}`;
  comfortValue.textContent = `${state.comfort} / 100`;
  comfortBar.style.width = `${state.comfort}%`;

  if (state.comfort >= 70) {
    comfortBar.className = "h-full bg-emerald-600 rounded-full transition-all duration-500";
    avatarMouth.setAttribute("d", "M35 41.5C37.5 44 42.5 44 45 41.5");
  } else if (state.comfort >= 40) {
    comfortBar.className = "h-full bg-sage-600 rounded-full transition-all duration-500";
    avatarMouth.setAttribute("d", "M35.5 42.5C37.5 43.2 42.5 43.2 44.5 42.5");
  } else {
    comfortBar.className = "h-full bg-amber-600 rounded-full transition-all duration-500";
    avatarMouth.setAttribute("d", "M35.5 43C37.5 41.5 42.5 41.5 44.5 43");
  }

  trainerCueBox.innerHTML = `💡 <strong>Hint:</strong> ${escapeHtml(state.trainerCue)}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTranscript() {
  transcriptEl.innerHTML = state.history.map((msg) => {
    if (msg.role === "student") {
      return `
        <div class="flex justify-end">
          <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-sage-600 text-white px-4 py-2.5 shadow-sm">
            <div class="text-[10px] font-semibold uppercase tracking-wide text-sage-100 mb-0.5">Student</div>
            <p class="text-sm leading-relaxed">${escapeHtml(msg.text)}</p>
          </div>
        </div>
      `;
    } else if (msg.mode === "distress_support") {
      return `
        <div class="flex justify-start">
          <div class="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tl-sm bg-caution-50 border border-caution-600/30 text-amber-950 px-4 py-2.5 shadow-sm">
            <div class="text-[10px] font-semibold uppercase tracking-wide text-caution-700 mb-0.5">Supervisor (Out of Character)</div>
            <p class="text-sm leading-relaxed">${escapeHtml(msg.text)}</p>
          </div>
        </div>
      `;
    } else {
      return `
        <div class="flex justify-start">
          <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tl-sm bg-canvas border border-slate-200/80 text-ink px-4 py-2.5">
            <div class="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-0.5">Margaret</div>
            <p class="text-sm leading-relaxed">${escapeHtml(msg.text)}</p>
          </div>
        </div>
      `;
    }
  }).join("");

  const count = state.history.length;
  turnCounterEl.textContent = count === 1 ? "1 message" : `${count} messages`;
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
}
export function render() {
  const p = state.phase
  const ready = ['ready','speaking'].includes(p)
  const paused = p === 'paused'
  const feedback = ['feedback','ended'].includes(p)
  setStatus(({processing:'thinking',paused:'distress'})[p] || p)
  if (feedback) statusText.textContent = p === 'ended' ? 'Ended' : 'Generating feedback'
  micBtn.disabled = !state.speechSupported || !(ready || p === 'listening')
  textInput.disabled = sendBtn.disabled = !ready
  document.querySelectorAll('.demo-chip').forEach(b => b.disabled = !ready)
  endSessionBtn.disabled = feedback
  replayBtn.disabled = !(ready || paused) || !state.voiceEnabled
  distressCard.classList.toggle('hidden', !paused)
  distressSummary.textContent = paused ? state.lastSpokenText : ''
  interimBox.classList.toggle('hidden', p !== 'listening')
  feedbackPanel.classList.toggle('hidden', !feedback)
  feedbackLoading.classList.toggle('hidden', p !== 'feedback')
  feedbackContent.classList.toggle('hidden', p !== 'ended')
  const m = state.metrics
  el('usage').textContent = feedback ? [
    m.requests+' provider attempts', m.input+' input tokens', m.output+' output tokens',
    m.thinking+' thinking tokens', m.unmeasured+' turns without full usage data',
    'Provider latency (ms) '+(m.latencies.join(', ') || 'unavailable'),
    'Paid equivalent for reported tokens '+m.equivalentUSD.toFixed(6)+' USD. Actual charges are not measured.'
  ].join(' / ') : ''
  finalComfortScore.textContent = state.comfort + '/100'
  iconSoundOn.classList.toggle('hidden', !state.voiceEnabled)
  iconSoundOff.classList.toggle('hidden', state.voiceEnabled)
  muteText.textContent = state.voiceEnabled ? 'Voice On' : 'Muted'
  const status = {pending:'AI not checked', unavailable:'AI unavailable', quota:'API quota exceeded',
    temporary:'Temporary connection failure', timeout:'AI request timed out', guard:'Local safeguards',
    invalid:'Invalid AI response', limit:'Request limit reached', duplicate:'Duplicate request'}
  const badge = el('mode')
  badge.textContent = state.mode === 'ai' ? 'AI connected' : 'Local practice - '+status[state.aiStatus]
  badge.className = 'rounded-full px-3 py-1.5 text-xs '+(state.mode === 'ai' ?
    'bg-sage-600 text-white' : 'bg-amber-100 text-amber-950')
  updateMargaretUI()
  if (turnCounterEl.dataset.count !== String(state.history.length)) {
    renderTranscript()
    el('diagnostics').replaceChildren(...state.history.filter(m => m.role !== 'student').map((m,i) => {
      const row = document.createElement('li')
      row.textContent = i ? 'Reply '+i+' / '+m.source+' / '+m.reason : 'Opening greeting / Local script'
      return row
    }))
    turnCounterEl.dataset.count = String(state.history.length)
  }
}
