export function readFormEntry(win) {
  if(!win || !win.location?.hash?.startsWith('#lengkapi-berkas')) return null;
  const match=/^#lengkapi-berkas\/(lbb_form_[0-9a-f-]{72})$/i.exec(win.location.hash);
  win.history.replaceState(win.history.state,'',win.location.pathname+win.location.search);
  return {secret:match?.[1]||'',request:null};
}
