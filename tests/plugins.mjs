import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../js/plugin-registry.js',import.meta.url),'utf8'),
  {window, AbortController});
const plugins = window.CleanTrackerPlugins;

test('deferred load shared across navigation, stale mount skipped and cleanup runs once', async()=>{
  const mounts=[];
  let loads=0, stops=0;
  plugins.register('graph',()=>{
    loads++;
    return (host,signal)=>{
      mounts.push(host);
      signal.addEventListener('abort',()=>stops++);
    };
  });
  assert.equal(loads,0);
  assert.throws(()=>plugins.register('graph',()=>{}),/duplicate/);
  const old=plugins.render('graph','old');
  plugins.deactivate('graph');
  await Promise.all([old, plugins.render('graph','new')]);
  assert.deepEqual(mounts,['new']);
  assert.equal(loads,1);
  plugins.deactivate('graph');
  plugins.deactivate('graph');
  assert.equal(stops,1);
});

test('failed load retries independently and render failures abort resources', async()=>{
  let attempts=0, signal;
  plugins.register('demo',()=>{
    if (!attempts++) throw Error('offline');
    return async(host,s)=>{ signal=s; throw Error('failed mount'); };
  });
  await assert.rejects(plugins.render('demo'),/offline/);
  await assert.rejects(plugins.render('demo'),/failed mount/);
  assert.ok(signal.aborted);
  await assert.rejects(plugins.render('unknown'),/Unknown/);
  plugins.register('working',()=>()=>{});
  await plugins.render('working');
});

test('disabled views stay unloaded and abort active or pending sessions', async()=>{
  let loads=0, calls=0, signal;
  plugins.register('optional',()=>{
    loads++;
    return (_,s,api)=>{calls++; signal=s; assert.equal(api.version,1)};
  },()=>({version:1}));
  plugins.setEnabled('optional',false);
  await plugins.render('optional');
  assert.equal(loads,0);
  plugins.setEnabled('optional',true);
  const pending=plugins.render('optional');
  plugins.setEnabled('optional',false);
  await pending;
  assert.equal(calls,0);
  plugins.setEnabled('optional',true);
  await plugins.render('optional');
  plugins.setEnabled('optional',false);
  assert.ok(signal.aborted);
  assert.equal(calls,1);
  assert.equal(plugins.isEnabled('optional'),false);
});
