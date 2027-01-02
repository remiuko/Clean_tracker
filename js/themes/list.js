/* Every theme, in picker order. Each name is a folder next to this file.
   Add one: make its folder, then add a line. Remove one: delete its folder and its line.
   Anyone who was using a removed theme gets Main. Folder names are in saved settings, so don't rename them.
   Raise THEMES_VERSION whenever a .js or .css file inside these folders changes.
     offline: pictures the theme needs without a connection. Paintings are saved when they are first shown. */
const THEMES_VERSION=238;
const THEMES_LIST=[
  { name:'main' },
  { name:'github' },
  { name:'ukiyoe' },
  { name:'ps1',offline:['desktop-icons.svg'] },
  { name:'comick' },
  { name:'apex' },
  { name:'vespers' },
  { name:'nocturne' },
  { name:'renaissance' },
  { name:'transit' }
];

/* The page and the service worker both read this file, so nothing else lists the themes.
   Shared styles come first, so a theme can always override them. */
const themeFiles=type=>[
  ...(type==='css'?['all','catalogue','painted','picker'].map(name=>'shared/'+name):[]),
  ...THEMES_LIST.map(theme=>theme.name+'/theme')
].map(file=>'js/themes/'+file+'.'+type+'?v='+THEMES_VERSION);
const themeShell=()=>[...themeFiles('css'),...themeFiles('js'),
  ...THEMES_LIST.flatMap(theme=>(theme.offline||[]).map(file=>'js/themes/'+theme.name+'/'+file))];
if(self.document){
  for(const href of themeFiles('css'))document.write('<link rel="stylesheet" href="'+href+'">');
  for(const src of themeFiles('js'))document.write('<script defer src="'+src+'"><\/script>');
}
