/* What devices share besides titles. Each owner registers its own part here, and sync (js/screens/sync/) uses it. */
const sharedData=new Map();
/**
 * Args:
 *   name (string): trackers, collections, views, name, showcase, saves, duels, reading or activity.
 *   part (Object): keys, the settings it is stored in. read(), its current value. write(value), which stores and shows a new one.
 */
const shareData=(name,part) => sharedData.set(name,part);
/** Puts a log of { id, t } in time order and keeps its newest entries. Every device has to do this the same way. */
const tidyLog=log => [...log].sort((a,b) => a.t-b.t||(a.id<b.id? -1:1)).slice(-2000);
