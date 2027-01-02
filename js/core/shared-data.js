/* What devices share besides titles. Each owner registers its own part here, and sync (js/screens/sync/) uses it. */
const sharedData=new Map();
/**
 * Args:
 *   name (string): trackers, collections, views, name, showcase, saves, duels or reading.
 *   part (Object): keys, the settings it is stored in. read(), its current value. write(value), which stores and shows a new one.
 */
const shareData=(name,part) => sharedData.set(name,part);
