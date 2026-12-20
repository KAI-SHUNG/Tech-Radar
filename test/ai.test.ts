import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aiRoutes} from '../src/application/ai.ts'

test('AI routing keeps API and read-only harness independent, fails closed',()=>{
  const a={infer:async()=>1},b={infer:async()=>2},runner={run:async()=>3}
  const models=new Map([['a',a],['b',b]])
  const runners=new Map([['r',runner]])
  for(const [model,provider] of models){
    const routes=aiRoutes({model,runner:'r'},models,runners)
    assert.equal(routes.model(),provider)
    assert.equal(routes.runner(),runner)
  }
  const missing=aiRoutes({model:'r',runner:'a'},models,runners)
  assert.throws(missing.runner,/blocked/)
  assert.throws(missing.model,/blocked/)
})
