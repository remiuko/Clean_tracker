THEMES.add({
  name:'PS1 CRT',
  caption:'90s desktop',
  dark:['#292c31','#383b40','#202225','#65696e','#99c9fb','#fafafa','#d0d5dc','#8bdad2'],
  light:['#c8c8c8','#d4d4d4','#eeeeee','#838383','#113679','#121212','#333333','#07585b'],
  art:'on',
  clearBar:true,
  groupedSettings:true,
  // The Workspace button moves into the desktop menu. Its place is kept, so focus, shortcuts and handlers still work.
  enter(){
    const menu=document.querySelector('#nav .nl'),button=document.querySelector('#nx_customize');
    if(!menu||!button)return;
    button.before(this.place??=document.createComment('Workspace button'));
    menu.append(button);
  },
  leave(){
    if(this.place?.isConnected)this.place.replaceWith(document.querySelector('#nx_customize'));
  }
});
