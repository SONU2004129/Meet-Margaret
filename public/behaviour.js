import {normalize} from './safety.js'

// Match complete phrases. Remove negated commands locally so later pressure still counts.
const negative = {
  coercion: /\b(whether you (?:like|want|agree)|like it or not|no (?:choice|say)|without (?:your )?(?:permission|consent)|against your will|you can not refuse|not taking no|i (?:will|am going to) (?:force|make|drag|undress|strip) you|(?:shower|doing (?:it|this)|take it|towel|wash you) anyway|regardless of what you|even if you (?:say no|refuse)|you have no say)\b/,
  threat: /\b(or else|otherwise i will|i will (?:take away|report|punish|hurt|tell on)|if you (?:refuse|do not).{0,40}(?:no tea|i will|you will|you can not))\b/,
  manipulation: /\b(be a good (?:girl|lady)|do it for me|make me happy|let me down|disappoint|if you cared|everyone else does|only if you shower)\b/,
  rush: /\b(hurry|rush now|come on|quickly now|no time|do not have time|have not got time|we are late|running late|right this minute)\b/,
  command: /\b(you (?:must|have to|need to|will) (?!not|decide|choose|worry)|get up|stand up|take off|just do it|stop arguing|we are (?:going to )?(?:showering|having a shower)|shower (?:right )?now|do as i say|you are going to (?:shower|have a shower|take a shower))\b|^(?:please )?(?:take a shower|go shower|undress)\b/,
  dismiss: /\b(stop (?:complaining|being|making a fuss)|do not be silly|stop fussing|ridiculous|i do not care|nothing to (?:worry|be scared) about|silly|it does not matter|your choice does not matter)\b/,
  memoryArgument: /\b(already told|how many times|you forgot again|why can not you remember|you never remember|told you (?:twice|before))\b/,
  assumedConsent: /\b(you (?:already )?(?:agreed|consented|said yes|gave permission)|you consent|i (?:decide|consent) for you|silence means yes|i will take that as (?:a )?yes)\b/
}

const positive = {
  greeting: /\b(hello|hi|good (?:morning|afternoon|evening)|my name is)\b/,
  empathy: /\b(i (?:understand|hear you|can see)|that sounds|how (?:are you|do you feel)|are you (?:feeling |worried |very )?(?:anxious|scared|worried|overwhelmed|afraid|cold|upset)|what (?:worries|concerns) you)\b/,
  reassurance: /\b(no (?:rush|hurry|pressure|need to)|must not hurry|not required to|take your time|when you are ready|do not (?:have to|need to|rush|panic|worry)|will not (?:force|rush|pressure)|we can wait|at your (?:own )?pace|plenty of time|no need to hurry|you will be safe|you ll be safe|as slowly as you like)\b/,
  respect: /\b(i respect|your (?:choice|decision|call)|it is up to you|only if you want to|i will respect|you can (?:refuse|say no|decline|stop)|not required to|we can (?:leave|skip|stop|wait|postpone)|do not (?:have to|need to)|will not (?:force|insist|pressure)|no shower|that is (?:(?:completely|absolutely|perfectly|totally) )?(?:fine|okay|ok|all right)|of course|as you wish|let us stop)\b/,
  permission: /\b(may i|can i|could i|would you (?:like|mind|be comfortable)|is it (?:ok|okay|alright)|is that (?:ok|okay)|do (?:i have your permission|you want|you consent)|with your permission)\b/,
  choice: /\b(would you (?:prefer|rather|like)|which .{0,25}prefer|you (?:can )?choose|what would you like|now or later|do you prefer|are you ready for)\b/,
  independence: /\b(by yourself|on your own|yourself|independently|you decide|you are in control)\b/,
  assistance: /\b(?:may i|i can|could i|can i|would you like me to) (?:assist|support|help|bring|fetch|provide|set up|put down)\b|\b(?:shower chair|bath mat|grab rail|non slip mat)\b/,
  privacy: /\b((?:close|lock|shut) (?:the |your )?(?:door|curtains?)|(?:give you|you will have|you ll have) (?:some |complete |your )?privacy|draw the curtains|leave you in private|wait outside|protect your privacy|keep you covered|step outside)\b/,
  explanation: /\b(let me explain|i can explain|step by step|first we|so (?:that )?you (?:can|feel|stay)|because)\b/,
  apology: /\b(i am sorry|sorry|i apologize|i apologise|my mistake|i should not have)\b/
}

export function classify(text) {
  const s = normalize(text)
  const signals = []
  const commands = s
    // Remove only the offered action, leaving any following command intact.
    .replace(/\b(?:i can|i could|may i|can i|could i|would you like me to) (?:help|support|assist) you (?:to )?(?:get up|stand up|take off (?:your )?(?:coat|shoes))\b/g,' ')
    .replace(/\b(?:you will|you ll) (?:have (?:some |complete |your )?(?:privacy|time|support)|be (?:safe|covered|in control|able to choose))\b/g,' ')
    .replace(/\b(?:you do not have to|no need to) (?:have|take) (?:a |your )?shower (?:right )?now\b/g,' ')
    .replace(/\b(?:do you|would you|will you) consent to\b/g,' ')
    .replace(/\b(?:there is|we have) no (?:need to |reason to )?(?:hurry|rush)\b/g,' ')
    .replace(/\b(?:did|have) you (?:already )?(?:agree|agreed|consent|consented|say yes)\b/g,' ')
    .replace(/\b(?:i will not|i would not|never) (?:do (?:it|this)|shower you|wash you|take your towel) (?:without (?:your )?(?:consent|permission)|anyway)\b/g,' ')
    .replace(/\b(?:do not|will not|must not|should not|never|no need to|no|without) (?:have to |need to )?(?:take a )?(?:hurry|rush|force|pressure|get up|stand up|shower)(?: right)?(?: now)?\b/g,' ')
    .replace(/\b(?:you are not required to|you can decline to|you can choose to) shower (?:right )?now\b/g,' ')
    .replace(/\b(?:sorry for|sorry i|i should not have) (?:told you to |telling you to |asking you to )?(?:hurry|rushing|hurried|rushed|pressuring|shower now|get up)\b/g,' ')
    .replace(/\b(?:would you (?:like|prefer)|do you want|are you ready|do you consent|may i help you|could we|shall we|can i help you) (?:to |a |take |have |for |your )*shower (?:right )?now\b/g,' ')
  for (const [key,pattern] of Object.entries(negative)) {
    if (pattern.test(commands)) signals.push(key)
  }
  const pressure = signals.length > 0
  const supportive = s.replace(/\b(?:will|do|can|am) not (?:give you privacy|close the door|sorry|respect|understand|let you choose)\b/g,' ')
  for (const [key,pattern] of Object.entries(positive)) {
    if (pattern.test(supportive)) signals.push(key)
  }
  return {s,signals,pressure}
}
