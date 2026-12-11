/* Browser memory adapter for the hosted (Vercel) build. Not included in the preview build. */
(function () {
  var KEY = 'firstCardBlueprint.myCard.v1';
  var ls = null;
  try {
    ls = window.localStorage;
    ls.setItem('__fcb_test__', '1');
    ls.removeItem('__fcb_test__');
  } catch (e) { ls = null; }
  window.FCBStore = {
    available: !!ls,
    read: function () { var raw = ls && ls.getItem(KEY); return raw ? JSON.parse(raw) : null; },
    write: function (obj) { if (ls) ls.setItem(KEY, JSON.stringify(obj)); },
    clear: function () { if (ls) ls.removeItem(KEY); }
  };
})();
