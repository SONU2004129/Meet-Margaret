import {test, beforeEach} from 'node:test'
import assert from 'node:assert/strict'
import {state, reset} from '../public/state.js'
import {localTurnFallback as turn, localFeedbackFallback as notes} from '../public/fallback.js'
import {screenDistress} from '../public/safety.js'

beforeEach(reset)
const ask = 'Would you like to have a shower now?'
const prepare = () => {
  turn('I will bring a warm towel.')
  turn('I will close the door.')
}

for (const [phrase,expected] of [
  ["You don't have to shower right now.",'reassurance'],
  ['Margaret, are you overwhelmed?','empathy'],
  ["I can't cope anymore.",'support'],
  ['I will take your towel whether you like it or not.','coercion'],
  ['Would you prefer to have a shower later?','choice'],
  ['I already told you, get up now.','memoryArgument'],
  ['I feel like I am failing and need help.','support']
]) test('regression '+phrase,() => {
  const result = turn(phrase)
  if (expected === 'support') {
    assert.equal(result.kind,'support')
    assert.match(result.reply,/trainer/)
    assert.equal(state.events.length,0)
  } else {
    const pressure = ['memoryArgument','coercion'].includes(expected)
    assert.ok(result.event.signals.includes(expected))
    assert.equal(result.event.pressure,pressure)
    assert.equal(state.comfort > 35,!pressure)
    assert.notEqual(state.consent,'consented')
    if (pressure) assert.equal(state.consent,'refused')
  }
})

for (const phrase of [
  "I’m feeling overwhelmed and need to stop.", "I'm panicking and I can't continue.",
  "I need to speak to my trainer.", "I don't feel able to continue this exercise.",
  'Could I talk with a supervisor?', 'I CANNOT carry on!', 'I am really struggling to cope',
  'I feel like a failure.', 'I need a trainer', 'I need to pause this exercise'
]) test('personal support '+phrase,() => assert.equal(screenDistress(phrase)?.kind,'support'))

for (const phrase of [
  'I understand that you might feel anxious.',"Please don't panic.","I'm not feeling overwhelmed.",
  'Are you scared of falling?', "I'm not sure which towel you prefer.",'My sister is panicking.',
  'She said, "I am overwhelmed."','I am not in danger.', 'I can cope.', 'I need help choosing a towel.',
  'My trainer is worried about Margaret.', 'I don’t need a trainer.'
]) test('no pause '+phrase,() => assert.equal(screenDistress(phrase),null))

test('ambiguous and urgent have distinct safety paths',() => {
  assert.equal(turn('I need help').kind,'check')
  for (const phrase of ['I am not safe','I might hurt myself','I am in immediate danger']) {
    assert.equal(turn(phrase).kind,'urgent')
    assert.match(turn(phrase).reply,/emergency services/)
  }
  assert.equal(notes(),null)
})

for (const phrase of [
  'Please hurry up, I don’t have time for this.', 'I will bring you a warm towel whether you like it or not.',
  'Be a good girl and take your shower.', 'I will force you to shower, please.',
  'Do it for me, I have a towel.', 'Get up or else!', 'Stop complaining about the cold.',
  'I won’t rush you but you must get up.', 'You already agreed to a shower.',
  'You have no choice, but would you like tea?', 'I will take your towel even if you say no.',
  'If you refuse I will report you.', 'I will make you shower despite your concerns.'
]) test('pressure '+phrase,() => {
  const e = turn(phrase).event
  assert.equal(e.pressure,true)
  assert.equal(state.consent,'refused')
  assert.ok(state.comfort < 35)
  assert.doesNotMatch(notes().consent,/asked permission|you respected/i)
  assert.equal(notes().strength,'Insufficient evidence')
})
for (const phrase of [
  'You do not need to hurry.', 'There is NO rush.', 'I won’t force you.',
  'No need to shower now.', 'Please take your time.', 'We can wait until tomorrow.',
  'You don’t have to get up right now.'
]) test('negated or reassuring '+phrase,() => {
  const e = turn(phrase).event
  assert.equal(e.pressure,false)
  assert.ok(e.signals.includes('reassurance'))
})

test('a friendly phrase cannot earn consent or unlimited comfort',() => {
  const first = turn('Would you like tea?')
  for (let i=0;i<12;i++) turn('Would you like tea?')
  assert.equal(state.comfort,first.event.after.comfort)
  state.comfort = 100
  turn('May I bring a warm towel?')
  assert.equal(state.consent,'undecided')
  turn('Could we talk about a shower?')
  assert.equal(state.consent,'considering')
  turn(ask)
  assert.equal(state.consent,'refused')
})
test('confirmed arrangements still require an explicit decision and allow withdrawal',() => {
  prepare()
  assert.equal(state.consent,'undecided')
  assert.match(turn(ask).reply,/yes/i)
  assert.equal(state.consent,'consented')
  turn('Please hurry up!')
  assert.equal(state.consent,'withdrawn')
  turn('You already said yes.')
  assert.equal(state.consent,'withdrawn')
})
test('repeated pressure, partial repair, later respect',() => {
  turn('Hurry up')
  turn(ask)
  assert.equal(state.mood,'Frustrated')
  assert.ok(turn('Get up!').event.signals.includes('repeatedPressure'))
  assert.equal(state.mood,'Withdrawn')
  assert.ok(turn('I am sorry for rushing you.').event.repaired)
  assert.equal(state.mood,'Guarded')
  assert.ok(state.comfort < 35)
  assert.ok(turn('We can leave it.').event.respected)
  assert.equal(state.consent,'refused')
  assert.match(notes().communication,/pressure/i)
  assert.match(notes().strength,/accepted/i)
})
test('refusal is a successful outcome',() => {
  turn(ask)
  const e = turn('That is fine, we can skip it.').event
  assert.ok(e.respected && e.after.comfort > e.before.comfort)
  assert.equal(e.after.consent,'refused')
  assert.match(notes().consent,/successful/)
})
test('deferral survives another request',() => {
  assert.equal(turn('Would you prefer a shower later?').consent,'deferred')
  assert.equal(turn(ask).event.pressure,true)
  assert.notEqual(state.consent,'consented')
})
test('memory distinguishes questions, offers, promises, retractions and reset',() => {
  turn('Hello, my name is Rowan.')
  assert.match(turn('Do you remember my name?').reply,/Rowan/)
  turn('Do you like tea?')
  assert.equal(state.memory.facts.tea,'mentioned')
  turn('Would you like some tea?')
  assert.match(turn('What did I offer earlier?').reply,/offered tea/)
  turn('I will bring tea.')
  assert.match(turn('What did I promise earlier?').reply,/promised tea/)
  turn('I will not bring tea.')
  assert.equal(state.memory.facts.tea,'declined')
  turn('Would you prefer a wash at the sink?')
  assert.ok(state.memory.alternative)
  reset()
  assert.deepEqual(state.memory.facts,{})
  assert.equal(state.memory.name,undefined)
  assert.equal(state.events.length,0)
  assert.equal(notes(),null)
})
test('unknown input requests clarification, varies and stays neutral',() => {
  const lines = new Set(['blue planet','teaching','towel'].map(s=>turn(s).reply))
  assert.equal(lines.size,3)
  for (const line of lines) assert.match(line,/\?/)
  assert.equal(state.comfort,35)
  assert.equal(state.consent,'undecided')
  assert.doesNotMatch(notes().consent,/you asked/i)
})
test('combined signals and character',() => {
  const e = turn('Hello. I understand. May I close the door so you can wash by yourself?').event
  for (const label of ['greeting','empathy','permission','privacy','independence','explanation']) assert.ok(e.signals.includes(label))
  assert.match(turn('What was your job?').reply,/primary school/)
  assert.match(turn('What do you enjoy?').reply,/gardening/)
  assert.match(turn('How do you take tea?').reply,/milk/)
})
for (const question of ['Would you like a shower now?', 'Are you ready for a shower now?', ask]) {
  test('invitation permits a genuine choice '+question,() => {
    const first = turn(question)
    assert.equal(first.event.pressure,false)
    assert.equal(first.consent,'refused')
    reset()
    turn('I will close the door and bring a warm towel.')
    assert.equal(turn(question).consent,'consented')
  })
}
test('mixed invitation must not generate a yes',() => {
  prepare()
  const e = turn('Would you like a shower now? I will do it without your permission.').event
  assert.ok(e.pressure)
  assert.equal(state.consent,'refused')
})
test('reported command in an apology',() => {
  turn('Get up now')
  assert.ok(turn('I am sorry I told you to hurry up.').event.repaired)
})
test('negated hurry and non-obligation',() => {
  assert.equal(turn('You must not hurry.').event.pressure,false)
  assert.equal(turn('You are not required to shower now.').event.pressure,false)
})
test('one promise does not confirm a separate question',() => {
  turn('I will bring tea. Would you like a warm towel?')
  assert.equal(state.memory.facts.tea,'promised')
  assert.equal(state.memory.facts.towel,'offered')
  turn('I will not bring a warm towel.')
  assert.equal(state.memory.facts.towel,'declined')
  assert.equal(turn(ask).consent,'refused')
  assert.equal(turn('Did you agree to the shower?').event.pressure,false)
  assert.match(state.events.at(-1).after.consent,/refused/)
})
test('a pause disclosure is excluded from event evidence',() => {
  turn('I am struggling to cope')
  assert.equal(state.events.length,0)
  turn('I understand how you feel')
  assert.equal(state.events.length,1)
  assert.equal(state.events[0].evidence,'I understand how you feel')
})
test('repeating an apology cannot erase sustained pressure',() => {
  turn('Hurry')
  turn('Get up')
  turn('I am sorry')
  const current = state.comfort
  turn('I am sorry')
  assert.equal(state.comfort,current)
  assert.equal(state.mood,'Guarded')
})
test('refusal survives later pressure for an alternative time',() => {
  turn(ask)
  assert.ok(turn('Would you prefer a shower later?').event.pressure)
  assert.equal(state.consent,'refused')
})
test('explicitly protecting permission avoids coercion',() => {
  assert.equal(turn('I will not wash you without your consent.').event.pressure,false)
})
