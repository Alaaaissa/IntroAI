/* IntroAI — reusable self-grading quiz engine.
 *
 * Usage in a chapter page:
 *   <div id="quiz" class="quiz-wrap"></div>
 *   <script src="assets/quiz.js"></script>
 *   <script>
 *     const QUIZ = [
 *       { type:'mcq', q:'...', options:['a','b','c'], answer:1, explain:'...' },
 *       { type:'tf',  q:'...', answer:true, explain:'...' },
 *       { type:'text',q:'...', accept:['relu','rectified linear unit'], explain:'...', hint:'one word' },
 *     ];
 *     renderQuiz(QUIZ, 'chapter1');
 *   </script>
 *
 * Question types:
 *   mcq  -> single correct option, `answer` is the 0-based index
 *   tf   -> true/false, `answer` is a boolean
 *   text -> typed answer, `accept` is an array of accepted strings (case/space-insensitive)
 */
(function () {
  const PASS = 0.8; // need 80% to pass a chapter test

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function labelType(t) {
    return t === 'mcq' ? 'multiple choice' : t === 'tf' ? 'true / false' : 'type the answer';
  }

  function norm(s) {
    return (s || '')
      .toString()
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[.,;:!?]+$/, '');
  }

  function answerText(item) {
    if (item.type === 'text') return item.accept[0];
    if (item.type === 'tf') return item.answer ? 'True' : 'False';
    return item.options[item.answer];
  }

  function saveScore(chapterId, correct, total) {
    try {
      localStorage.setItem('introai_' + chapterId, JSON.stringify({ correct, total, ts: Date.now() }));
    } catch (e) { /* storage disabled — fine */ }
  }

  function loadBadge(chapterId) {
    try {
      const raw = localStorage.getItem('introai_' + chapterId);
      if (!raw) return '';
      const s = JSON.parse(raw);
      const pct = Math.round((s.correct / s.total) * 100);
      return '<div class="prev-score">Last attempt: <strong>' + s.correct + '/' + s.total + '</strong> (' + pct + '%)</div>';
    } catch (e) { return ''; }
  }

  window.renderQuiz = function (quiz, chapterId, mountId) {
    const mount = document.getElementById(mountId || 'quiz');
    if (!mount) return;
    mount.innerHTML = '';

    const form = el('form', 'quiz-form');
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    quiz.forEach(function (item, i) {
      const card = el('div', 'q-card');
      card.dataset.index = i;
      card.appendChild(el('div', 'q-head',
        '<span class="q-num">Q' + (i + 1) + '</span><span class="q-type">' + labelType(item.type) + '</span>'));
      card.appendChild(el('div', 'q-text', item.q));

      if (item.type === 'mcq') {
        const opts = el('div', 'q-options');
        item.options.forEach(function (opt, oi) {
          const id = 'q' + i + '_o' + oi;
          const wrap = el('label', 'opt');
          wrap.setAttribute('for', id);
          wrap.innerHTML = '<input type="radio" name="q' + i + '" id="' + id + '" value="' + oi + '"><span>' + opt + '</span>';
          opts.appendChild(wrap);
        });
        card.appendChild(opts);
      } else if (item.type === 'tf') {
        const opts = el('div', 'q-options q-tf');
        [['true', 'True'], ['false', 'False']].forEach(function (pair) {
          const id = 'q' + i + '_' + pair[0];
          const wrap = el('label', 'opt');
          wrap.setAttribute('for', id);
          wrap.innerHTML = '<input type="radio" name="q' + i + '" id="' + id + '" value="' + pair[0] + '"><span>' + pair[1] + '</span>';
          opts.appendChild(wrap);
        });
        card.appendChild(opts);
      } else {
        const inp = el('input', 'q-input');
        inp.type = 'text';
        inp.name = 'q' + i;
        inp.setAttribute('autocomplete', 'off');
        inp.placeholder = item.hint ? item.hint : 'Type your answer…';
        card.appendChild(inp);
      }

      card.appendChild(el('div', 'q-feedback'));
      form.appendChild(card);
    });

    mount.appendChild(form);

    const bar = el('div', 'quiz-actions');
    const submit = el('button', 'btn btn-primary', 'Submit & Grade');
    submit.type = 'button';
    const reset = el('button', 'btn btn-ghost', 'Reset');
    reset.type = 'button';
    bar.appendChild(submit);
    bar.appendChild(reset);
    mount.appendChild(bar);

    const result = el('div', 'quiz-result', loadBadge(chapterId));
    mount.appendChild(result);

    submit.addEventListener('click', function () { grade(quiz, chapterId, form, result); });
    reset.addEventListener('click', function () { renderQuiz(quiz, chapterId, mountId); });

    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([mount]);
  };

  function grade(quiz, chapterId, form, result) {
    let correct = 0;
    quiz.forEach(function (item, i) {
      const card = form.querySelector('.q-card[data-index="' + i + '"]');
      const fb = card.querySelector('.q-feedback');
      let ok = false, given = null;

      if (item.type === 'text') {
        const inp = form.querySelector('input[name="q' + i + '"]');
        given = inp ? inp.value : '';
        ok = item.accept.map(norm).indexOf(norm(given)) !== -1;
      } else {
        const sel = form.querySelector('input[name="q' + i + '"]:checked');
        given = sel ? sel.value : null;
        if (item.type === 'tf') ok = (given === String(item.answer));
        else ok = (given !== null && Number(given) === item.answer);
      }

      card.classList.remove('correct', 'wrong');
      card.classList.add(ok ? 'correct' : 'wrong');
      if (ok) correct++;

      fb.innerHTML = ok
        ? '<span class="tag ok">Correct</span> ' + (item.explain || '')
        : '<span class="tag no">Not quite</span> Answer: <strong>' + answerText(item) + '</strong>. ' + (item.explain || '');
    });

    const total = quiz.length;
    const pct = Math.round((correct / total) * 100);
    const passed = correct / total >= PASS;
    saveScore(chapterId, correct, total);

    result.innerHTML =
      '<div class="score ' + (passed ? 'pass' : 'fail') + '">' +
      '<div class="score-num">' + correct + ' / ' + total + '</div>' +
      '<div class="score-pct">' + pct + '% — ' + (passed ? 'PASS ✅' : 'keep going 🔁 (need 80%)') + '</div>' +
      '</div>';

    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([form]);
    result.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
})();
