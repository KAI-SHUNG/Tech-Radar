import {routes} from '../src/web/routes.ts'
import {isIPv4} from 'node:net'
import assert from 'node:assert/strict'

const {PORT,RADAR_PUBLIC_HOST:host,RADAR_PUBLIC_PORT:port,RADAR_PUBLIC_URL:url}=process.env
assert(isIPv4(host||'') && host!=='0.0.0.0','Set a specific LAN IPv4 address')
for(const value of [PORT,port])assert(/^\d+$/.test(value)&&+value>0&&+value<=65535,'Invalid port')
const site=routes(url,'public')
assert(site.origin.startsWith('https://')&&site.prefix==='/', 'Expected HTTPS subdomain at /')
if(process.argv.includes('--validate'))process.exit(0)

const local='http://127.0.0.1:'+PORT
const publicBase='http://'+host+':'+port
const get=async url=>fetch(url,{signal:AbortSignal.timeout(2000),redirect:'error'})
const report=await get(publicBase+site.library)
assert.equal(report.status,200)
const html=await report.text()
assert(html.includes('data-report=')&&html.includes(site.origin+site.library+'/')&&!html.includes('settings-link'))
assert.equal((await get(local+site.settings)).status,200)
assert.equal((await get(publicBase+site.config)).status,404)
assert.equal((await get(publicBase+site.activity)).status,404)
assert.equal((await get(publicBase+site.search)).status,200)
