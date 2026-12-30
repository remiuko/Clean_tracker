// Move the existing Workspace control into the desktop menu. Returning it
// to its original position keeps its focus, shortcuts and handlers intact.
(() => {
  const root = document.documentElement;
  const menu = document.querySelector('#nav .nl');
  const edit = document.querySelector('#nx_customize');
  if (!menu || !edit) return;
  const anchor = document.createComment('Workspace button');
  function apply() {
    if (root.dataset.skin === 'ps1') {
      if (edit.parentNode === menu) return;
      edit.before(anchor);
      menu.append(edit);
    } else if (anchor.isConnected) {
      anchor.replaceWith(edit);
    }
  }
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['data-skin']});
  apply();
})();
