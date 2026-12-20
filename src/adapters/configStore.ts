import { DatabaseSync } from 'node:sqlite'
import type {Versions} from '../application/config.ts'
import type {Config,Source} from '../domain/sources.ts'
const healthKey=(s:Source)=>JSON.stringify([s.id,s.adapter,s.endpoint,s.credentialRef])

export function configStore(path:string,seed:Config):Versions & {close():void}{
  const db=new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS health (key TEXT PRIMARY KEY, data TEXT NOT NULL)')
  db.exec('CREATE TABLE IF NOT EXISTS configs (revision INTEGER PRIMARY KEY, note TEXT NOT NULL, data TEXT NOT NULL)')
  const insert=db.prepare('INSERT OR IGNORE INTO configs VALUES (?,?,?)')
  insert.run(1,'初始配置',JSON.stringify({...seed,revision:1}))
  return {
    health(s){
      const row=db.prepare('SELECT data FROM health WHERE key=?').get(healthKey(s))
      return row?JSON.parse(String(row.data)):undefined
    },
    record(s,result){
      db.prepare('INSERT OR REPLACE INTO health VALUES (?,?)').run(healthKey(s),JSON.stringify(result))
    },
    get(revision){
      const row=revision===undefined?db.prepare('SELECT data FROM configs ORDER BY revision DESC LIMIT 1').get():
        db.prepare('SELECT data FROM configs WHERE revision=?').get(revision)
      if(!row)throw Error('版本不存在')
      return JSON.parse(String(row.data))
    },
    history(){return db.prepare('SELECT revision,note FROM configs ORDER BY revision DESC').all() as {revision:number,note:string}[]},
    append(next,note){return insert.run(next.revision,note,JSON.stringify(next)).changes===1},
    close(){db.close()}
  }
}
