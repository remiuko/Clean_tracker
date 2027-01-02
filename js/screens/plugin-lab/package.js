// Versioned, data-only interchange. Never compile source in the tracker.
const format='clean-tracker.plugin'
const version=1
const limit=512*1024
const types=['effect','chart','layout']
const speeds=['.5','1','2']

function checkSize(bytes){
  if(bytes>limit)throw Error('Plugin files must be 512 KiB or smaller.')
}

function validate(pkg){
  if(pkg?.format!==format)throw Error('Choose a Plugin Lab JSON file or a standalone .js drawing.')
  if(pkg.version!==version)throw Error('Unsupported plugin version. This Lab reads version 1.')
  if(Object.keys(pkg).some(k=>!['format','version','name','type','code','ink','speed'].includes(k)))
    throw Error('Unexpected plugin fields. Export the drawing without extra settings or permissions.')
  if(typeof pkg.name!=='string'||!pkg.name.trim()||pkg.name.length>60||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(pkg.name))
    throw Error('Enter a plugin name of 1–60 characters.')
  if(!types.includes(pkg.type))throw Error('Choose effect, chart or layout.')
  if(typeof pkg.ink!=='string'||!/^#[a-f0-9]{6}$/i.test(pkg.ink))throw Error('Use an ink colour like #9893ff.')
  if(![.5,1,2].includes(pkg.speed))throw Error('Speed must be 0.5, 1 or 2.')
  if(typeof pkg.code!=='string'||!pkg.code.trim()||pkg.code.includes('\0'))
    throw Error('Include JavaScript source for a draw function.')
  return {name:pkg.name.trim(),index:types.indexOf(pkg.type),code:pkg.code,ink:pkg.ink.toLowerCase(),speed:speeds[[.5,1,2].indexOf(pkg.speed)]}
}

export function encodePlugin({name,index,code,ink,speed}){
  const pkg={format,version,name,type:types[index],code,ink,speed:Number(speed)}
  validate(pkg)
  const text=JSON.stringify(pkg,null,2)+'\n'
  checkSize(new TextEncoder().encode(text).length)
  return text
}

export async function readPlugin(file){
  checkSize(file.size)
  const source=await file.text()
  if(/\.js$/i.test(file.name)){
    const name=file.name.slice(0,-3).slice(0,60).trim()||'Imported drawing'
    return {...validate({format,version,name,type:'effect',code:source,ink:'#9893ff',speed:1}),raw:true}
  }
  let pkg
  try{pkg=JSON.parse(source)}catch{throw Error('Invalid JSON. Select a Plugin Lab export or a .js file.')}
  return validate(pkg)
}

export function uniqueName(name,records){
  const names=new Set(records.map(row=>row.name.toLowerCase()))
  let candidate=name
  for(let i=2;names.has(candidate.toLowerCase());i++){
    const suffix=' ('+i+')'
    candidate=name.slice(0,60-suffix.length).trimEnd()+suffix
  }
  return candidate
}
