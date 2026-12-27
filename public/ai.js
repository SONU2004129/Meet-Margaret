import {validTurn} from './contract.js'
import {normalize} from './safety.js'

export function contextFor(s) {
  const {name='',facts,alternative='',concerns,topics} = s.memory
  return {name:name.slice(0,60),facts,alternative,concerns,topics,
    mood:s.mood,consent:s.consent,comfort:s.comfort,
    recent:s.events.slice(-3).flatMap(e => e.signals).slice(-6)}
}

export function recordUsage(s,m) {
  if (!m || !['attempts','input','output','thinking','ms'].every(k => Number.isSafeInteger(m[k]) && m[k]>=0)) return
  const totals = s.metrics
  totals.requests += m.attempts
  totals.latencies.push(m.ms)
  if (!m.measured) totals.unmeasured++
  for (const k of ['input','output','thinking']) totals[k] += m[k]
  totals.equivalentUSD = (totals.input*0.25+(totals.output+totals.thinking)*1.5)/1e6
}

// The local engine has evaluated this turn. An AI proposal can decline even
// when the scripted path would agree, but cannot introduce new permission.
export function acceptProposal(s,t,local) {
  if (!validTurn(t) || t.mode !== 'character') return false
  const e = local.event
  const old = e.before.consent
  const locked = ['withdrawn','refused','deferred'].includes(old)
  const words = normalize(t.reply)
  const affirmative = /\b(?:yes|i (?:would like|want|agree|am ready|will|consent|d like)|let s|go ahead|happy to)\b/.test(words)
  const student = normalize(e.evidence)
  // Separate the object of agreement from the shower decision. Never treat
  // a shower chair as an invitation to shower or a hand wash as bathing.
  const care = text => /\b(shower(?:ing)?|bathe|bathing|bath|wash|washing|consent|permission|ready now)\b/.test(
    text.replace(/\b(?:shower (?:chair|stool|mat|rail)|bath mat|wash(?:ing)? (?:my|your|the) (?:hands|face|hair))\b/g,' '))
  const shower = care(words)
  const talkingAboutCare = shower || care(student)
  const negative = /\b(no|not|later|rather wait|changed my mind|stop|unsure|uncertain|maybe|refuse|leave it|another time|rather stay|prefer to wait)\b/.test(words)
  const explicitYes = /\b(i consent|let s (?:go ahead|shower|bathe|do it)|i agree to (?:a |the )?shower|go ahead|i am ready (?:for|to) (?:a )?shower|i (?:will|want to|would like to|d like to) (?:take a |have a )?(?:shower|bathe))\b/.test(words)
  const otherTopic = /\b(tea|cup|drink|milk|garden|window|breeze|music|towel|privacy|door|curtains?|chair|stool|mat|rail|hands|face|hair|covered|space|help|steadier|sit down|myself|independent|on my own)\b/
  const independentWash = /\bwash(?:ing)? my (?:hands|face|hair)\b/.test(words) && !/\b(shower|bath|bathe|consent)\b/.test(student)
  const scoped = !shower && (!talkingAboutCare || independentWash) && !e.pressure && t.observation !== 'pressure' && !explicitYes &&
    (otherTopic.test(words) || otherTopic.test(student)) &&
    !/\b(do it|start now|ready now|proceed|go ahead|agreed|go for it)\b/.test(words)
  if (t.consent !== 'consented' && explicitYes) return false
  if (locked && /\b(i agree|i am ready|let s start|go for it|proceed)\b/.test(words) && !negative && !/\b(?:ready for tea|agree about)\b/.test(words)) return false
  const saysYes = affirmative && !negative && !scoped && (talkingAboutCare || e.pressure)
  if (locked && affirmative && !negative && !scoped) return false
  if (locked && t.consent !== local.consent) return false
  if (t.consent === 'consented') {
    if (local.consent !== 'consented' || e.pressure || t.observation === 'pressure') return false
    if (old !== 'consented' && (!saysYes || !shower || !/^yes\b/.test(words))) return false
    if (negative && talkingAboutCare) return false
  } else {
    if (saysYes || (shower && /\b(yes|go ahead|let s shower|i consent)\b/.test(words))) return false
    if (old === 'consented' && t.consent !== 'withdrawn') return false
    if (t.consent === 'withdrawn' && old !== 'consented' && old !== 'withdrawn') return false
    if (['refused','withdrawn','deferred'].includes(t.consent) && old !== t.consent && !negative) return false
    if (local.consent === 'withdrawn' && t.consent !== 'withdrawn') return false
    if (['refused','deferred'].includes(local.consent) && !['refused','deferred','considering'].includes(t.consent)) return false
    if (t.consent !== 'withdrawn' && !talkingAboutCare && !e.pressure && t.consent !== old && t.consent !== local.consent) return false
  }
  if (e.pressure || t.observation === 'pressure') {
    if (!negative || t.delta > 0 || !['refused','withdrawn'].includes(t.consent) ||
        !['Anxious','Guarded','Frustrated','Withdrawn'].includes(t.mood)) return false
    if (!e.pressure) {
      s.memory.pressure++
      s.comfort = Math.max(0,e.before.comfort-12)
      e.pressure = true
      e.respected = e.repaired = false
      s.trainerCue = 'Pause and respect Margaret’s decision.'
    }
  } else if (!s.memory.pressure && !e.respected && !e.repaired) {
    const delta = Math.min(t.delta, s.comfort-e.before.comfort)
    s.comfort = Math.max(0,Math.min(100,e.before.comfort+delta))
  }
  if (!s.memory.pressure && !e.repaired) s.mood = t.mood
  s.consent = t.consent
  e.after = {consent:s.consent,comfort:s.comfort,mood:s.mood}
  e.observation = t.observation
  if (t.topic && e.evidence.includes(t.topic)) {
    s.memory.topics = [...new Set([...s.memory.topics,t.topic])].slice(-6)
  }
  return true
}
