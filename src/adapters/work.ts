import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import type {WorkStore,Task} from '../application/work.ts'

export function digest(value:unknown){
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,24)
}
export function workStore(path:string):WorkStore & {close():void}{
  const db=new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,kind TEXT NOT NULL,data TEXT NOT NULL);')
  const find=db.prepare('SELECT data FROM tasks WHERE id=?')
  return {
    get(id){const row=find.get(id);return row?JSON.parse(String(row.data)):undefined},
    all(kind){return db.prepare('SELECT data FROM tasks WHERE kind=? ORDER BY rowid DESC').all(kind).map(r=>JSON.parse(String(r.data)) as Task)},
    save(task,version){
      const data=JSON.stringify(task)
      if(version===undefined)return db.prepare('INSERT OR IGNORE INTO tasks VALUES(?,?,?)').run(task.id,task.kind,data).changes===1
      return db.prepare("UPDATE tasks SET data=? WHERE id=? AND json_extract(data,'$.version')=?").run(data,task.id,version).changes===1
    },
    close(){db.close()}
  }
}
