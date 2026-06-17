/* learn.js — active-learning layer for chapter pages.
 *
 * Adds, with localStorage persistence (per chapter, read from <body data-chapter>):
 *   - confidence ratings  (.confidence[data-concept] with .conf-btn[data-v])
 *   - self-explanation notes (textarea.self-explain[data-concept])  ← Feynman technique
 *   - an in-chapter progress bar (.cp-fill / .cp-label)
 *   - a live "review before the test" list (#review-list) of shaky concepts
 *
 * Each concept's title is read from an element with [data-concept-title="<key>"].
 */
(function () {
  function cid() { return (document.body && document.body.dataset.chapter) || 'chapter'; }
  function key(kind, concept) { return 'introai_' + kind + '_' + cid() + '_' + concept; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var CONCEPTS = [];

  function init() {
    // Confidence widgets
    document.querySelectorAll('.confidence').forEach(function (w) {
      var concept = w.dataset.concept;
      if (CONCEPTS.indexOf(concept) === -1) CONCEPTS.push(concept);
      var saved = get(key('conf', concept));
      w.querySelectorAll('.conf-btn').forEach(function (b) {
        if (saved && b.dataset.v === saved) b.classList.add('sel');
        b.addEventListener('click', function () {
          w.querySelectorAll('.conf-btn').forEach(function (x) { x.classList.remove('sel'); });
          b.classList.add('sel');
          set(key('conf', concept), b.dataset.v);
          update();
        });
      });
    });

    // Self-explanation textareas (debounced autosave)
    document.querySelectorAll('textarea.self-explain').forEach(function (t) {
      var concept = t.dataset.concept;
      var saved = get(key('note', concept));
      if (saved) t.value = saved;
      var timer;
      t.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { set(key('note', concept), t.value); }, 400);
      });
    });

    update();
  }

  function update() {
    var rated = 0, shaky = [];
    CONCEPTS.forEach(function (c) {
      var v = get(key('conf', c));
      if (v) rated++;
      if (v === '1') shaky.push(c);
    });

    var total = CONCEPTS.length || 1;
    var pct = Math.round((rated / total) * 100);
    var fill = document.querySelector('.cp-fill');
    var label = document.querySelector('.cp-label');
    if (fill) fill.style.width = pct + '%';
    if (label) label.textContent = rated + ' / ' + total + ' concepts reviewed';

    var box = document.getElementById('review-list');
    if (box) {
      if (shaky.length === 0) {
        box.innerHTML = '<span class="empty">Nothing flagged as shaky. If you\'ve reviewed everything, take the test below. ✅</span>';
      } else {
        var items = shaky.map(function (c) {
          var node = document.querySelector('[data-concept-title="' + c + '"]');
          var title = node ? node.textContent.trim() : c;
          return '<li><a href="#c-' + c + '">' + title + '</a></li>';
        }).join('');
        box.innerHTML = '<ul>' + items + '</ul>';
      }
    }
  }

  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
