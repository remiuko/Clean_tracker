import test from 'node:test'
import assert from 'node:assert/strict'
import {chartPoint} from '../js/screens/plugin-lab/chart.js'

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

import {livePoint} from '../js/screens/plugin-lab/chart.js'
test('live views send disjoint fields and never share the tracker record',()=>{
  const item={title:'Private',notes:'secret',story:0,art:9,world:8,characters:7,status:'Reading',read:0,total:42}
  const ranking=new Map([[item,{rank:1,elo:1600}]])
  const point=metric=>livePoint(item,metric,ranking,6,'Title 1')
  const ratings=point('ratings')
  assert.deepEqual(ratings,{metric:'ratings',title:'Title 1',scores:[0,9,8,7],average:6})
  ratings.scores[0]=10
  assert.equal(item.story,0)
  assert.deepEqual(point('rank'),{title:'Title 1',metric:'rank',rank:1,elo:1600,rankedCount:1})
  assert.deepEqual(point('reading'),{title:'Title 1',metric:'reading',status:'Reading',read:0,total:42,latest:null})
})
