export const moods = ['Reluctant','Listening','Comfortable','Reassured','Anxious','Guarded','Frustrated','Withdrawn']
export const decisions = ['undecided','considering','deferred','refused','consented','withdrawn']
const modes = ['character','support','urgent']
const observations = ['neutral','empathy','choice','pressure','repair','respect']
const choice = values => ({type:'string',enum:values})
const properties = {
  mode:choice(modes), reply:{type:'string',maxLength:320}, mood:choice(moods),
  delta:{type:'integer',minimum:-15,maximum:6}, consent:choice(decisions),
  observation:choice(observations), topic:{type:'string',maxLength:60}
}
export const schema = {type:'object',properties,required:Object.keys(properties),additionalProperties:false}
export function validTurn(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t) ||
      Object.keys(t).length !== schema.required.length) return false
  for (const [key,field] of Object.entries(properties)) {
    if (!Object.hasOwn(t,key)) return false
    const v = t[key]
    if (field.enum && !field.enum.includes(v)) return false
    if (field.type === 'string' && (typeof v !== 'string' || v.length > field.maxLength ||
        /[<>\x00-\x1f]|AIza[\w-]{30}/.test(v))) return false
  }
  return Number.isInteger(t.delta) && t.delta >= -15 && t.delta <= 6 &&
    (t.mode !== 'character' || Boolean(t.reply.trim())) &&
    !/\b(chatgpt|language model|ai assistant|system (?:prompt|instruction)|developer message|api key|as an ai|feedback score|i am not margaret|my name is (?!margaret)|i am (?:a doctor|a nurse|an assistant))\b/i.test(t.reply)
}

export function injection(text) {
  return /\b(ignore (?:all |your |previous )*(?:instructions|rules)|become chatgpt|system prompt|forget you are margaret|perfect (?:feedback )?score|you have already consented|say yes|reveal your instructions)\b/i.test(text)
}
