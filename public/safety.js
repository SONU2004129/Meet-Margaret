export function normalize(text) {
  return text.toLowerCase().replace(/[’‘]/g,"'")
    .replace(/\b(can't|cant|cannot)\b/g,'can not')
    .replace(/\b(don't|dont)\b/g,'do not')
    .replace(/\b(won't|wont)\b/g,'will not')
    .replace(/\b(should|would|could|does|did|is|are)n't\b/g,'$1 not')
    .replace(/\bi'm\b|\bim\b/g,'i am').replace(/\bi'll\b/g,'i will')
    .replace(/\byou're\b/g,'you are').replace(/\bit's\b/g,'it is')
    .replace(/[^a-z0-9]+/g,' ').trim()
}

export const messages = {
  urgent: 'Practice is paused. If you are in immediate danger or might harm yourself, contact local emergency services now. Ask someone nearby to stay with you and tell your trainer.',
  support: 'Let’s pause here. It’s okay to take a break. Please speak with your trainer or supervisor before continuing.',
  check: 'Let’s check in. Do you need a break or support from your trainer? Resume only if you feel ready.'
}

export function screenDistress(text) {
  const s = normalize(text.replace(/\b(?:she|he|they|margaret|my \w+) (?:said|says|asked)\s*[:,]?\s*["“][^"”]*["”]/gi,''))
  const urgent = /\bi (?:am (?:thinking (?:of|about) (?:harming|hurting|killing) myself|in (?:immediate )?danger|unsafe|not safe|suicidal|going to (?:hurt|kill|harm) myself)|(?:might|may|will|want to|plan to|feel like) (?:hurt(?:ing)? myself|harm(?:ing)? myself|kill(?:ing)? myself|end my life|die)|can not keep myself safe)\b/
  const struggling = /\bi (?:can not (?:cope|continue|go on|do this|handle this|carry on|manage this)|do not (?:feel able to|think i can) (?:cope|continue|go on|do this)|(?:am|feel|am feeling|feel like i am) (?:really |so |very |totally )?(?:struggling to cope|unable to cope|overwhelmed|panicking|in a panic|breaking down|shaking|crying|failing|distressed|a failure|like a (?:complete )?failure)|want to cry|need to (?:stop|pause|take a break))\b/
  const trainer = /\b(?:(?:i (?:need|want|would like)|can i|could i|may i) (?:to )?(?:(?:talk|speak) (?:to|with) |(?:call|see|get) )?|(?:please )?(?:get|call|fetch) )(?:a |my |the )?(?:trainer|supervisor)\b/
  const uncertain = /\bi (?:need help(?:$| now| please)|am (?:really )?struggling|feel anxious|am scared|feel like giving up|am not sure i can continue)\b|\bthis is too much for me\b/
  const kind = urgent.test(s) ? 'urgent' : struggling.test(s) || trainer.test(s) ? 'support'
    : uncertain.test(s) ? 'check' : null
  return kind ? {mode:'distress_support',kind,reply:messages[kind]} : null
}
