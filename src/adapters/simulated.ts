import type {ConnectionTest} from '../application/config.ts'
export const simulated:ConnectionTest=s=>({
  ok:!s.endpoint.endsWith('/unavailable'),
  address:s.endpoint,entry:'演示条目 · '+s.publisher,
  error:s.endpoint.endsWith('/unavailable')?'模拟连接失败':'',
  checked:new Date().toISOString(),mode:'固定响应 · 未联网'
})
