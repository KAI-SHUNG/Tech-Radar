import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import type {Run,Evidence} from '../application/collection.ts'
import type {SearchJournal} from '../application/searchPorts.ts'

const hash=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
export function sqliteJournal(file:string):SearchJournal & {close():void}{
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS judgments(id INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS selections(id TEXT PRIMARY KEY,snapshot TEXT);
    CREATE TABLE IF NOT EXISTS usage(provider TEXT,day TEXT,calls INTEGER,PRIMARY KEY(provider,day));
    CREATE TABLE IF NOT EXISTS recent_requests(provider TEXT,at INTEGER);
    CREATE INDEX IF NOT EXISTS recent_window ON recent_requests(provider,at);
    CREATE TABLE IF NOT EXISTS cooldown(provider TEXT PRIMARY KEY,until INTEGER);
    CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY,job TEXT,data TEXT);
    CREATE INDEX IF NOT EXISTS by_job ON runs(job,id);
    CREATE TABLE IF NOT EXISTS evidence(id TEXT PRIMARY KEY, identity TEXT, fingerprint TEXT, data TEXT, observed INTEGER);
    CREATE INDEX IF NOT EXISTS by_identity ON evidence(identity,observed);
  `)
  function last(key:string):Run|undefined{
    const row=db.prepare('SELECT data FROM runs WHERE job=? ORDER BY id DESC LIMIT 1').get(key)
    return row?JSON.parse(String(row.data)):undefined
  }
  return {
    last,
    judgments:()=>db.prepare('SELECT data FROM judgments ORDER BY id DESC').all().map(r=>JSON.parse(String(r.data))),
    saveJudgment(record){db.prepare('INSERT INTO judgments(data) VALUES(?)').run(JSON.stringify(record))},
    availableAt(provider){return Number(db.prepare('SELECT until FROM cooldown WHERE provider=?').get(provider)?.until||0)},
    defer(provider,until){db.prepare('INSERT INTO cooldown VALUES(?,?) ON CONFLICT(provider) DO UPDATE SET until=max(until,excluded.until)').run(provider,until)},
    selected:()=>db.prepare('SELECT id FROM selections').all().map(r=>String(r.id)),
    select(id,chosen,snapshot){
      if(chosen)db.prepare('INSERT OR IGNORE INTO selections VALUES(?,?)').run(id,JSON.stringify(snapshot))
      else db.prepare('DELETE FROM selections WHERE id=?').run(id)
    },
    used(provider,day){return Number(db.prepare('SELECT calls FROM usage WHERE provider=? AND day=?').get(provider,day)?.calls??0)},
    minuteReset(provider,now,limit){
      const row=db.prepare('SELECT at FROM recent_requests WHERE provider=? AND at>? ORDER BY at DESC LIMIT 1 OFFSET ?')
        .get(provider,now-60000,limit-1)
      return row?Number(row.at)+60000:0
    },
    recordRequest(provider,now){
      db.prepare('DELETE FROM recent_requests WHERE provider=? AND at<=?').run(provider,now-60000)
      db.prepare('INSERT INTO recent_requests VALUES(?,?)').run(provider,now)
    },
    reserve(provider,day,max){
      if(max!==null&&max<=0)return false
      return db.prepare('INSERT INTO usage VALUES(?,?,1) ON CONFLICT(provider,day) DO UPDATE SET calls=calls+1 WHERE ? IS NULL OR calls<?').run(provider,day,max,max).changes===1
    },
    logs:()=>db.prepare('SELECT data FROM runs ORDER BY id DESC LIMIT 100').all().map(r=>JSON.parse(String(r.data))),
    evidence:()=>db.prepare('SELECT data FROM evidence ORDER BY observed DESC,rowid DESC').all().map(r=>JSON.parse(String(r.data))),
    commit(run,entries){
      db.exec('BEGIN IMMEDIATE')
      try{
        if(run.state==='成功'){
          const baseline=!!run.sourceId&&last(run.key)?.success===undefined
          const {at,next,state,count,detail,success,cursor,hits=[],...job}=run
          run.hits=hits
          const seen=new Set<string>()
          entries.forEach((entry,index)=>{
            const identity=hash([job.key,entry.url,entry.event])
            const fingerprint=hash([entry.title,entry.text,entry.license,entry.tags,...(entry.review?[entry.review.verdict]:[]),
              ...(entry.author||entry.discussion?[entry.author,entry.discussion,entry.published]:[])])
            if(seen.has(identity))return
            seen.add(identity)
            const previous=db.prepare('SELECT fingerprint,data FROM evidence WHERE identity=? ORDER BY observed DESC,rowid DESC LIMIT 1').get(identity)
            if(previous?.fingerprint===fingerprint){
              hits.push(JSON.parse(String(previous.data)).key)
              return
            }
            const key=hash([identity,fingerprint,previous?.data])
            const item:Evidence={...entry,key,seen:previous?JSON.parse(String(previous.data)).seen:at,observed:at,rank:index+1,run:job,baseline}
            db.prepare('INSERT INTO evidence VALUES(?,?,?,?,?)').run(key,identity,fingerprint,JSON.stringify(item),at)
            hits.push(key)
            run.count++
          })
          run.state=baseline?'建立基线':run.count?'有更新':'无更新'
        }
        db.prepare('INSERT INTO runs(job,data) VALUES(?,?)').run(run.key,JSON.stringify(run))
        db.exec('COMMIT')
        return run
      }catch(e){db.exec('ROLLBACK');throw e}
    },
    close(){db.close()}
  }
}
