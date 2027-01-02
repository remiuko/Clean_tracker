/* Display choices, one saved value each, under shelf.ui. */
const PREFS={
  get(name,otherwise){try{return localStorage.getItem('shelf.ui.'+name)??otherwise}catch(e){return otherwise}},
  put(name,value){try{localStorage.setItem('shelf.ui.'+name,value)}catch(e){}}
};
