import test from 'node:test'
import assert from 'node:assert/strict'
import {encodePlugin,readPlugin,uniqueName} from '../js/screens/plugin-lab/package.js'
import {examples} from '../js/screens/plugin-lab/examples.js'

const file=value=>new File([JSON.stringify(value)],'test.plugin.json')
test('all templates and speeds round-trip with only portable fields',async()=>{
  for(const [index,example] of examples.entries()){
    const row={name:example.name,index,speed:['.5','1','2'][index],ink:'#987abc',code:example.draw.toString()}
    const pkg=JSON.parse(encodePlugin({...row,id:'local',favourite:true,thumbnail:'private',revision:42}))
    assert.deepEqual(Object.keys(pkg).sort(),['code','format','ink','name','speed','type','version'])
    assert.deepEqual(await readPlugin(file(pkg)),row)
  }
})
test('reject invalid packages and oversized files',async()=>{
  const good=JSON.parse(encodePlugin({name:'x',index:1,code:'function draw(){}',ink:'#111111',speed:'1'}))
  for(const bad of [{version:2},{type:'script'},{code:''},{name:42},{ink:'#fff'},{speed:0},{id:'existing'},{autoRun:true},{code:null}]){
    await assert.rejects(readPlugin(file({...good,...bad})))
  }
  await assert.rejects(readPlugin(new File(['{'],'bad.json')),/Invalid JSON/)
  await assert.rejects(readPlugin(new File(['x'.repeat(524289)],'big.js')),/512/)
  assert.equal(uniqueName('Silk',[{name:'silk'},{name:'Silk (2)'}]),'Silk (3)')
})
