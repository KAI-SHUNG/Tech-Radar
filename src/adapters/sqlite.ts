import { DatabaseSync } from 'node:sqlite'
import type { PublicationStore } from '../application/publish.ts'
import { summary,type Summary,type ReportPair } from '../domain/report.ts'

export function sqliteStore(filename:string): PublicationStore & {close():void} {
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA busy_timeout = 3000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT NOT NULL, rev TEXT NOT NULL, info TEXT NOT NULL,
      human TEXT NOT NULL, ai TEXT NOT NULL, PRIMARY KEY (id,rev)
    );
    CREATE TABLE IF NOT EXISTS current_reports (
      id TEXT PRIMARY KEY, rev TEXT NOT NULL,
      FOREIGN KEY (id,rev) REFERENCES reports(id,rev)
    );
    CREATE TABLE IF NOT EXISTS publication_events (
      id TEXT NOT NULL, rev TEXT NOT NULL, notice TEXT NOT NULL,
      PRIMARY KEY (id,rev), FOREIGN KEY (id,rev) REFERENCES reports(id,rev)
    );
  `)
  const list=db.prepare(`SELECT info FROM reports JOIN current_reports USING(id,rev)
    ORDER BY julianday(json_extract(info,'$.generatedAt')) DESC, id`)
  const history=db.prepare('SELECT info FROM reports WHERE id=? ORDER BY rowid DESC')
  const find=db.prepare('SELECT * FROM reports WHERE id=? AND rev=?')
  const event=db.prepare('SELECT notice FROM publication_events WHERE id=? AND rev=?')
  const info=(r:Record<string,unknown>):Summary=>JSON.parse(String(r.info))

  return {
    latest:()=>list.all().map(info),
    history:id=>history.all(id).map(info),
    get(id,rev){
      const r=find.get(id,rev)
      return r ? {...info(r),human:r.human,ai:r.ai} as ReportPair : undefined
    },
    notice(row) {
      const r=event.get(row.reportId,row.revision)
      return r ? JSON.parse(String(r.notice)) : undefined
    },
    commit(p,notice,expected){
      db.exec('BEGIN IMMEDIATE')
      try {
        const current=db.prepare('SELECT rev FROM current_reports WHERE id=?').get(p.reportId)
        if(current?.rev!==expected)throw Error('Concurrent publication')
        db.prepare('INSERT INTO reports VALUES (?,?,?,?,?)').run(p.reportId,p.revision,JSON.stringify(summary(p)),p.human,p.ai)
        db.prepare('INSERT INTO current_reports VALUES (?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev').run(p.reportId,p.revision)
        db.prepare('INSERT INTO publication_events VALUES (?,?,?)').run(p.reportId,p.revision,JSON.stringify(notice))
        db.exec('COMMIT')
      } catch(err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
    close:()=>db.close()
  }
}
