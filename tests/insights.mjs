import assert from 'node:assert/strict';
import {snapshot} from '../js/tracker-insights.js';
const input = {title:'Test',genre:'Drama',read:5,readAt:123,story:9,notes:'private',cover:'private',
  reviews:[{t:123,ch:2,art:7,text:'private',attachments:['private']}],
  journal:[{t:120,ch:1,text:'private'}]};
const data=JSON.parse(JSON.stringify(snapshot([input])));
assert.deepEqual(data,[{title:'Test',genre:'Drama',read:5,readAt:123,story:9,
  reviews:[{t:123,ch:2,art:7}],journal:[{t:120,ch:1}]}]);
assert.deepEqual(snapshot([]),[]);
