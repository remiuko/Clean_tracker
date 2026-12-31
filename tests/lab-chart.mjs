import test from 'node:test'
import assert from 'node:assert/strict'
import {chartPoint} from '../js/lab-chart.js'

test('chart exposes only display fields and distinguishes zero from missing',()=>{
  const title={
    title:'Test',story:0,characters:7,art:'',world:'8.5',read:0,latest:20,total:'',
    status:'Reading',notes:'private',reviews:[1],journal:[2],cover:'secret'
  }
  const ranking=new Map([[title,{rank:1,elo:1850}]])
  assert.deepEqual(chartPoint(title,'rank',ranking,5.1667),{
    title:'Test',metric:'rank',scores:[0,null,8.5,7],read:0,latest:20,total:null,
    status:'Reading',rank:1,elo:1850,rankedCount:1,average:5.1667
  })
  assert.equal(chartPoint(title,'rank',null,null).rankedCount,null)
  assert.equal(chartPoint(title,'rank',new Map(),null).rank,null)
})
