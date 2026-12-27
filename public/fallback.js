import {state} from './state.js'
import {classify} from './behaviour.js'
import {screenDistress, normalize} from './safety.js'

const topics = {
  tea: /\btea\b/,
  towel: /\b(?:warm(?:ed)? |heat(?:ed)? )(?:a |the |your |up )*(?:nice )?towels?\b/,
  privacy: /\b(?:privacy|door|curtain|covered)\b/,
  safety: /\b(?:non slip mat|bath mat|shower chair|grab rail)\b/,
  music: /\bmusic\b/
}

function remember(text, memory, signals) {
  const s = normalize(text)
  const name = s.match(/\b(?:my name is|i am called|call me) ([a-z]+)\b/)
  if (name) memory.name = name[1][0].toUpperCase()+name[1].slice(1)
  const changed = []
  let continuation = false
  const clauses = text.match(/[^.!?;]+[.!?;]?/g) || []
  for (const sentence of clauses) {
    continuation = false
    for (const fragment of normalize(sentence).split(/\b(?:and|then)\b/)) {
      const clause = fragment.trim()
      const question = sentence.includes('?')
      const refused = /\b(?:no(?! rush| pressure| hurry)|not|never|without|decline)\b/.test(clause)
      const promised = !question && !refused && ((continuation && /^(?:bring|make|provide|get|close|warm|play|give|keep) /.test(clause.trim())) || /\b(?:i will|i promise to|i have|we will|i am going to) (?:bring|provide|make|get|warm|heat|give|close|shut|keep|put|play|use|arrange|protect|draw)\b/.test(clause))
      continuation = promised
      const offered = /\b(?:would you (?:like|prefer)|do you want|may i|can i|i can|could i|how about|shall i)\b/.test(clause)
      for (const [key,pattern] of Object.entries(topics)) {
        if (!pattern.test(clause)) continue
        const commitment = promised && (key !== 'privacy' || /\b(close|shut|give|protect|draw|keep you covered)\b/.test(clause))
        const status = refused ? 'declined' : commitment ? 'promised' : offered ? 'offered' : 'mentioned'
        if (status === 'mentioned' && memory.facts[key]) continue
        if (status === 'offered' && memory.facts[key] === 'promised') continue
        memory.facts[key] = status
        if (status === 'promised' || status === 'offered') changed.push(key)
      }
    }
  }
  if (changed.length) signals.push('arrangement')
  if (/\b(wash at the sink|sponge bath|strip wash|washcloth)\b/.test(s)) memory.alternative = s.match(/\b(wash at the sink|sponge bath|strip wash|washcloth)\b/)[0]
  return changed
}

// Only a direct invitation following distinct, explicit arrangements can prompt a yes.
export function decideConsent(before, context) {
  const {pressure, respect, later, invitation, discuss, prepared, stop} = context
  if (pressure || stop) return before === 'consented' || before === 'withdrawn' ? 'withdrawn' : 'refused'
  if (['refused','withdrawn','deferred'].includes(before)) return before
  if (later) return 'deferred'
  if (respect && !invitation && context.postpone) return before === 'consented' ? before : 'deferred'
  if (invitation && before !== 'consented') return prepared ? 'consented' : 'refused'
  if (discuss && before === 'undecided') return 'considering'
  return before
}

function respond(ctx, memory, event) {
  const {s,signals,pressure,invitation,discuss,later,changed} = ctx
  const has = key => signals.includes(key)
  function vary(key,...lines) {
    const index = memory.variants[key] || 0
    memory.variants[key] = index + 1
    return lines[index % lines.length]
  }
  if (event.before.consent === 'consented' && event.after.consent === 'withdrawn')
    return 'Stop, please. I’ve changed my mind. I don’t want a shower.'
  if (pressure) {
    if (memory.pressure > 1) return vary('again','I’ve said no. Please give me some space.','Please stop asking. I want to be left alone.')
    if (has('assumedConsent')) return 'I can speak for myself. No, I don’t want a shower.'
    if (has('coercion') || has('threat')) return 'No. Please leave my things alone and step back. I don’t want a shower.'
    return vary('pressure','Please don’t rush me. I don’t want a shower.','No, I’ll stay here. Let me decide for myself.')
  }
  if (event.respected) return vary('respect','Thank you for listening. I’d like to stay here for now.','I appreciate having a choice. Let’s leave it there.')
  if (has('apology')) return memory.pressure > 0 ? 'Thank you for saying that. I still need some space.' : 'Thank you. Let’s take our time.'
  if (ctx.stop) return 'Let’s stop. I’d rather stay here.'
  if (later && ['withdrawn','refused'].includes(event.before.consent)) return 'I would rather leave it. Please let me bring it up again.'
  if (later || (ctx.respect && event.after.consent === 'deferred'))
    return vary('later','Later would suit me better. I’ll decide then.','I’d like to wait a little longer, thank you.')
  if (invitation) {
    if (event.after.consent === 'consented') return 'Yes, I’d like a shower now. Please let me set the pace.'
    return 'No, thank you. I’m worried about getting cold and slipping.'
  }
  if (discuss) return 'We can talk about it. I haven’t agreed to a shower.'
  if (/\b(?:did you agree|your decision|what did you decide|did you say yes)\b/.test(s)) {
    if (event.after.consent === 'consented') return 'I said yes to a shower. I still want to go slowly.'
    if (event.after.consent === 'withdrawn') return 'I changed my mind. I do not want a shower.'
    if (event.after.consent === 'refused') return 'I said no to a shower.'
    return 'I have not agreed to a shower.'
  }
  if (/\b(teacher|occupation|job|work|living)\b/.test(s)) return 'I taught primary school. I loved reading stories to my class.'
  if (/\b(garden|gardening|hobbies|enjoy)\b/.test(s)) return 'I enjoy gardening and listening to familiar music.'
  if (/\b(my name|who am i)\b/.test(s) && !s.includes('my name is'))
    return memory.name ? 'You introduced yourself as '+memory.name+'.' : 'Would you remind me of your name?'
  if (/\b(?:your name|who are you)\b/.test(s)) return 'I am Margaret Wilson.'
  if (has('greeting')) return vary('hello','Hello'+(memory.name ? ', '+memory.name : '')+'. I was just settling into my chair.','It’s nice to have a little company.')
  if (/\bwhat (?:were|are) (?:we|you) (?:worried|concerned) about\b/.test(s)) return 'I was thinking about '+memory.concerns.join(' and ')+'.'
  if (has('empathy')) return vary('feel','I’m a little uneasy about slipping. I’d like some time.','I worry about losing my privacy in the bathroom.')
  if (changed.includes('tea')) return vary('tea','Tea with milk would be lovely, thank you.','Just a splash of milk in mine, please.')
  if (changed.includes('towel')) return vary('towel','A warm towel would help with the chill.','That sounds cosy. I do feel the cold.')
  if (changed.includes('privacy')) return 'Privacy matters to me. I like having the door closed.'
  if (changed.includes('safety')) return 'That might help me feel steadier on my feet.'
  if (has('privacy')) return 'I appreciate the privacy. Please wait outside for me.'
  if (has('assistance')) return 'Thank you for offering. Could you stay nearby while I try?'
  if (has('independence')) return 'I like to do what I can for myself.'
  if (has('reassurance') || has('respect')) return vary('time','Thank you for giving me time.','It helps to know I can decide.')
  if (/\b(earlier|remember|promis|promised|offered|arranged|mentioned|before)\b/.test(s)) {
    const item = Object.keys(topics).find(k => topics[k].test(s)) || Object.keys(memory.facts).at(-1)
    const label = {tea:'tea',towel:'a warm towel',privacy:'privacy',safety:'help with slipping',music:'music'}[item]
    const status = memory.facts[item]
    if (status === 'promised' || status === 'offered') return 'You '+status+' '+label+'.'
    if (memory.alternative) return 'We discussed another option, a '+memory.alternative+'.'
    return 'I’m not sure we arranged that. Could you remind me?'
  }
  if (topics.tea.test(s)) return 'I like my tea with milk.'
  if (topics.music.test(s)) return 'I enjoy tunes I can sing along to.'
  if (has('permission') || has('choice')) return 'Could you tell me a little more about the options?'
  if (has('explanation')) return 'I see. Could we go one step at a time?'
  return vary('unknown','Could you explain what you mean?','I’m not sure I follow. Could you say that another way?','What did you have in mind?')
}

export function localTurnFallback(text, session = state) {
  const support = screenDistress(text)
  if (support) return support
  const {memory,events} = session
  const snapshot = () => ({mood:session.mood, comfort:session.comfort, consent:session.consent})
  const before = snapshot()
  const ctx = classify(text)
  const {s,signals} = ctx
  const has = key => signals.includes(key)
  ctx.respect = has('respect') || (has('reassurance') && ['refused','withdrawn','deferred'].includes(before.consent))
  ctx.postpone = /\b(?:skip|postpone|leave it|wait|no shower|do not have to|not required to|do not need to)\b/.test(s)
  ctx.stop = /\b(?:stop now|we can stop|we will stop|let s stop|cancel the shower)\b/.test(s)
  const careText = s.replace(/\b(?:shower (?:chair|stool|mat|rail)|bath mat|wash (?:your|my) (?:hands|face|hair))\b/g,'equipment')
  ctx.discuss = /\b(?:discuss|talk about|explain)\b.*\bshower/.test(careText)
  ctx.later = /\b(?:shower|wash)\b/.test(careText) && /\b(later|tomorrow|after|another time|postpone|not now)\b/.test(careText)
  ctx.invitation = !ctx.discuss && !ctx.later && !has('respect') &&
    /\b(?:would you (?:like|prefer)|do you want|are you ready|do you consent) (?:to |a |take |have |for |your )*shower\b/.test(careText)
  const declined = ['refused','deferred','withdrawn'].includes(before.consent)
  if (declined && (ctx.invitation || (ctx.later && !ctx.respect && has('choice')))) {
    ctx.pressure = true
    signals.push('ignoredRefusal')
  }
  const {pressure} = ctx
  if (pressure && memory.pressure) signals.push('repeatedPressure')
  const respected = declined && !pressure && ctx.respect
  const repaired = !pressure && has('apology') && memory.pressure > 0 &&
    events.findLast(e => e.pressure || e.repaired)?.pressure === true
  ctx.prepared = /^(?:margaret )?(?:would you (?:like|prefer)|do you want|are you ready|do you consent) (?:to |a |take |have |for |your )*shower(?: (?:right )?now)?(?: please)?$/.test(s) &&
    memory.facts.towel === 'promised' && memory.facts.privacy === 'promised' && !memory.pressure
  ctx.changed = pressure ? [] : remember(text,memory,signals)
  session.consent = decideConsent(before.consent,ctx)
  const novel = signals.some(key => !events.some(e => e.signals.includes(key)))
  const delta = pressure ? -Math.min(20,12+memory.pressure*4) : repaired ? 3 :
    respected && !events.some(e => e.respected) ? 8 : novel && !memory.pressure ? 5 : 0
  session.comfort = Math.max(0,Math.min(100,before.comfort+delta))
  if (pressure) {
    memory.pressure++
    session.mood = memory.pressure >= 3 ? 'Withdrawn' : memory.pressure === 2 ? 'Frustrated' :
      has('threat') || has('coercion') ? 'Anxious' : 'Guarded'
  } else if (repaired) {
    memory.pressure--
    session.mood = memory.pressure ? 'Guarded' : 'Listening'
  } else if (delta > 0) {
    session.mood = memory.pressure > 1 ? 'Guarded' : session.comfort >= 60 ? 'Comfortable' :
      respected || has('reassurance') || has('choice') ? 'Reassured' : 'Listening'
  }
  const event = {turn:events.length+1,evidence:text,signals,before,after:snapshot(),pressure,respected,repaired}
  const reply = respond(ctx,memory,event)
  if (/slipping/.test(reply) && !memory.concerns.includes('slipping')) memory.concerns.push('slipping')
  if (/privacy/i.test(reply) && !memory.concerns.includes('privacy')) memory.concerns.push('privacy')
  events.push(event)
  session.trainerCue = pressure ? 'Pause and listen to Margaret’s decision.' :
    respected ? 'You respected her decision.' : 'Give Margaret time and let her choose.'
  return {mode:'in_character', reply, mood:session.mood, consent:session.consent, event}
}

export function localFeedbackFallback(events = state.events) {
  if (!events.length) return null
  const pressure = events.some(e => e.pressure)
  const respected = events.some(e => e.respected)
  const has = key => events.some(e => !e.pressure && e.signals.includes(key))
  return {
    communication: pressure ? 'Pressure was applied. Slow down and listen.' :
      has('empathy') ? 'You checked in with Margaret.' : 'Give Margaret time to describe her concerns.',
    consent: pressure ? 'Pressure undermines consent. Stop when Margaret declines.' :
      respected ? 'You respected Margaret’s refusal. That is a successful outcome.' :
      has('permission') ? 'You asked permission. Wait for a clear answer.' : 'Ask permission and wait for an answer.',
    dignity: pressure ? 'Give Margaret space and control over her care.' :
      has('privacy') ? 'You addressed privacy.' : 'Ask what would help protect her privacy.',
    strength: events.findLast(e => e.pressure || e.respected)?.respected ? 'You accepted her decision.' : events.some(e => e.repaired) ? 'You began to repair the conversation.' :
      !pressure && has('choice') ? 'You invited a preference.' : 'Insufficient evidence',
    improvement: 'Leave room for a no. A shower is optional.'
  }
}
