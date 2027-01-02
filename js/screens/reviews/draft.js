/* The review being written. Other parts call dropDraft; only the reviews folder changes it. */
let draft=null,armD=false;
/** Forgets the review being written. The copy saved with its title stays. */
function dropDraft() { draft=null; armD=false }

const defaultTags={ good: [],bad: [] };

function tagBank(k) {
  try {
    const saved=JSON.parse(localStorage.getItem(KEY+'.tags')||'{}');
    return [...new Set([...(defaultTags[k]||[]),...(Array.isArray(saved[k])? saved[k]:[])])]
  } catch(e) {
    return defaultTags[k]||[]
  }
}

function saveTag(k,t) {
  try {
    const saved=JSON.parse(localStorage.getItem(KEY+'.tags')||'{}');
    saved[k]=[...new Set([...(saved[k]||[]),t])];
    localStorage.setItem(KEY+'.tags',JSON.stringify(saved))
  } catch(e) { saveFailed('that tag',e) }
}

const blank=i => ({ i,id: '',t: 0,ch: '',mode: 'Reading',context: '',characters: '',art: '',story: '',world: '',text: '',good: [],bad: [],attachments: [] });

function reviewDraft(m) {
  return normalDraft(m.reviewDraft)||blank(cur())
}

function paintOv() {
  const v=avg(draft),o=$('#dov'),u=$('#dob');
  if(o) o.textContent=v===null? '–':f1(v);
  if(u) u.style.cssText=barT(v)
}
