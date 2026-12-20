import ts from 'typescript'
import {readFileSync,readdirSync} from 'node:fs'
import {posix as path} from 'node:path'
import assert from 'node:assert/strict'

const rules:Record<string,string[]>={
  domain:['domain'],application:['domain','application'],
  web:['web','application','domain'],adapters:['application','domain']
}
const external:Record<string,string[]>={
  domain:[],application:['node:util'],web:['node:http','node:fs','node:crypto','lucide','markdown-it'],
  adapters:['node:sqlite','node:fs','node:crypto','node:https','node:dns/promises','node:util','ipaddr.js','cheerio']
}
const files=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>/\.[jt]s$/.test(f))
  .map(f=>f.split('\\').join('/'))
const edges=new Map<string,string[]>()
for(const file of files){
  const layer=file.split('/')[0]
  const text=readFileSync('src/'+file,'utf8')
  if(file!=='web/routes.ts')assert(!text.includes('/revisions/'),'Deep link outside routes: '+file)
  const refs:string[]=[]
  const ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest)
  function visit(n:ts.Node){
    const spec=ts.isImportDeclaration(n)||ts.isExportDeclaration(n)?n.moduleSpecifier:
      ts.isCallExpression(n)&&(n.expression.kind===ts.SyntaxKind.ImportKeyword||n.expression.getText(ast)==='require')?n.arguments[0]:null
    if(spec){
      assert(ts.isStringLiteral(spec),'Dynamic dependency: '+file)
      if(spec.text.startsWith('.')){
        const target=path.join(path.dirname(file),spec.text)
        assert(files.includes(target),'Missing module '+target)
        assert(file==='main.ts'||rules[layer]?.includes(target.split('/')[0]),file+' -> '+target)
        refs.push(target)
      }else assert(file==='main.ts'||external[layer]?.includes(spec.text),file+' -> '+spec.text)
    }
    ts.forEachChild(n,visit)
  }
  visit(ast)
  edges.set(file,refs)
}
const seen=new Set<string>()
function walk(file:string,stack:string[]){
  assert(!stack.includes(file),'Cycle: '+[...stack,file].join(' -> '))
  if(seen.has(file))return
  seen.add(file)
  for(const ref of edges.get(file)!)walk(ref,[...stack,file])
}
for(const file of files)walk(file,[])
console.log(files.length,'modules checked: boundaries and cycles OK')
