(function(){
  'use strict';

  var body = document.getElementById('termBody');
  var state = document.getElementById('termState');
  var term = document.getElementById('heroTerm');
  if (!body) return;

  // One project being built, start to finish. Deliberately not the four process steps
  // from the section below — this is the texture of the work, not a summary of it.
  // a page can supply its own log through window.HERO_TERM_SCRIPT
  var SCRIPT = window.HERO_TERM_SCRIPT || [
    { t: 'cmd',  text: 'figma --frame "Личный кабинет"' },
    { t: 'out',  text: 'компоненты, варианты, автолейауты' },
    { t: 'ok',   text: 'библиотека собрана' },
    { t: 'cmd',  text: 'states --check all' },
    { t: 'wait', text: 'загрузка, ошибка, пустой список, длинное значение', ms: 1000 },
    { t: 'ok',   text: 'все состояния нарисованы' },
    { t: 'cmd',  text: 'build --html --css --js' },
    { t: 'wait', text: 'вёрстка по макету', ms: 1000 },
    { t: 'ok',   text: 'собрано без упрощений' },
    { t: 'cmd',  text: 'adapt --devices mobile,tablet,desktop' },
    { t: 'out',  text: '375px · 768px · 1440px, ок' },
    { t: 'cmd',  text: 'handoff --review' },
    { t: 'wait', text: 'сверка макета и реализации', ms: 800 },
    { t: 'done', text: 'расхождений нет' }
  ];

  var TYPE_MS = 22;      // per character on command lines
  var LINE_PAUSE = 260;  // beat between lines
  var HOLD = 4200;       // how long the finished log stays before restarting

  var timer = null;
  var running = false;

  function line(cls, text){
    var el = document.createElement('div');
    el.className = 'term__line ' + cls;
    body.appendChild(el);
    // keep the newest line in view without a scrollbar
    body.scrollTop = body.scrollHeight;
    return el;
  }

  function wait(ms){
    return new Promise(function(res){ timer = setTimeout(res, ms); });
  }

  // commands type out character by character; output lines just appear, the way a
  // real terminal behaves
  function type(el, text, prefix){
    return new Promise(function(res){
      var i = 0;
      el.innerHTML = '<span class="term__prompt">' + prefix + '</span><span class="term__text"></span><span class="term__caret"></span>';
      var slot = el.querySelector('.term__text');
      (function step(){
        if (i >= text.length){
          var caret = el.querySelector('.term__caret');
          if (caret) caret.remove();
          return res();
        }
        slot.textContent += text.charAt(i++);
        body.scrollTop = body.scrollHeight;
        timer = setTimeout(step, TYPE_MS);
      })();
    });
  }

  async function run(){
    running = true;
    body.innerHTML = '';
    if (state){ state.textContent = 'build'; state.className = 'term__state'; }

    for (var i = 0; i < SCRIPT.length; i++){
      var step = SCRIPT[i];

      if (step.t === 'cmd'){
        await type(line('is-cmd'), step.text, '$ ');
        await wait(LINE_PAUSE);
        continue;
      }

      if (step.t === 'wait'){
        var el = line('is-wait');
        el.innerHTML = '<span class="term__spin"></span>' + step.text;
        await wait(step.ms || 800);
        el.classList.add('is-settled');
        el.innerHTML = '<span class="term__tick">✓</span>' + step.text;
        await wait(160);
        continue;
      }

      var cls = step.t === 'ok' ? 'is-ok' : step.t === 'done' ? 'is-done' : 'is-out';
      var row = line(cls);
      row.textContent = (step.t === 'ok' ? '✓ ' : step.t === 'done' ? '● ' : '  ') + step.text;
      await wait(step.t === 'done' ? 400 : LINE_PAUSE);
    }

    if (state){ state.textContent = 'live'; state.className = 'term__state is-live'; }

    await wait(HOLD);
    running = false;
    run();
  }

  // only animate while the hero is actually on screen
  if ('IntersectionObserver' in window){
    new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting && !running) run();
        else if (!entry.isIntersecting && timer){ clearTimeout(timer); running = false; }
      });
    }, { threshold: 0.1 }).observe(term);
  } else {
    run();
  }

  // reduced motion: show the finished log, no typing
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    if (timer) clearTimeout(timer);
    running = true;
    body.innerHTML = '';
    SCRIPT.forEach(function(s){
      var cls = s.t === 'cmd' ? 'is-cmd' : s.t === 'ok' || s.t === 'wait' ? 'is-ok' : s.t === 'done' ? 'is-done' : 'is-out';
      var el = line(cls);
      el.textContent = (s.t === 'cmd' ? '$ ' : s.t === 'ok' || s.t === 'wait' ? '✓ ' : s.t === 'done' ? '● ' : '  ') + s.text;
    });
    if (state){ state.textContent = 'live'; state.className = 'term__state is-live'; }
  }
})();
