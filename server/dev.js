import {parseEnv} from 'node:util'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {Readable} from 'node:stream'
import {pathToFileURL} from 'node:url'
import {simulation} from '../api/simulation.js'

export function createApp(handle = simulation) {
  return createServer(async (req,res) => {
    try {
      const path = req.url.split('?')[0]
      if (path === '/api/simulation') {
        const controller = new AbortController()
        res.on('close', () => controller.abort())
        const response = await handle(new Request('http://localhost/api/simulation',{
          method:req.method, headers:req.headers, signal:controller.signal,
          ...(req.method === 'POST' ? {body:Readable.toWeb(req), duplex:'half'} : {})
        }))
        res.writeHead(response.status,Object.fromEntries(response.headers))
        return res.end(await response.text())
      }
      const file = path === '/' ? '/index.html' : path
      if (!/^\/(index\.html|styles\.css|[a-z]+\.js)$/.test(file) || !['GET','HEAD'].includes(req.method)) {
        return res.writeHead(404).end()
      }
      const data = await readFile(new URL('../public'+file,import.meta.url))
      const mime = {html:'text/html',js:'text/javascript',css:'text/css'}
      res.writeHead(200,{'Content-Type':mime[file.split('.')[1]]+'; charset=utf-8',
        'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'})
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const env = parseEnv(await readFile(new URL('../.env',import.meta.url),'utf8'))
    for (const name of ['GEMINI_API_KEY','GEMINI_MODEL','GEMINI_FREE_TIER_CONFIRMED']) {
      if (env[name]) process.env[name] ??= env[name]
    }
  } catch { /* Missing or unreadable configuration keeps local practice available. */ }
  const port = Number(process.env.PORT || 3000)
  createApp().listen(port,'127.0.0.1',() => console.log('http://127.0.0.1:'+port))
}
