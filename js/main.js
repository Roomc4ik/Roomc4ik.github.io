(function(){
  'use strict';

  // Preloader — a ~2s bar that also waits for the real page load, so slow
  // connections get the assets in before the site is revealed.
  var preloader = document.getElementById('preloader');
  var preloaderFill = document.getElementById('preloaderFill');
  var preloaderPercent = document.getElementById('preloaderPercent');
  var preloaderStatus = document.getElementById('preloaderStatus');

  // Shown once per visit: coming back from a case page (or reloading) skips it.
  var INTRO_KEY = 'shelmy-intro-seen';
  var introSeen = false;
  try { introSeen = sessionStorage.getItem(INTRO_KEY) === '1'; } catch (e) {}

  if (preloader && introSeen){
    preloader.style.transition = 'none';
    preloader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('page-in');
  } else if (preloader){
    var MIN_DURATION = 1600;
    var start = Date.now();
    var pageLoaded = document.readyState === 'complete';
    var finished = false;
    var ticker;

    window.addEventListener('load', function(){ pageLoaded = true; });

    function setProgress(p){
      preloaderFill.style.transform = 'scaleX(' + p + ')';
      preloaderPercent.textContent = Math.round(p * 100) + '%';
    }

    function reveal(){
      if (finished) return;
      finished = true;
      clearInterval(ticker);
      try { sessionStorage.setItem(INTRO_KEY, '1'); } catch (e) {}
      // bar and label reach 100% together, then the loader fades
      setProgress(1);
      preloaderStatus.textContent = 'ГОТОВО';
      setTimeout(function(){
        preloader.classList.add('is-done');
        document.body.classList.remove('is-loading');
        document.body.classList.add('page-in');
      }, 260);
    }

    // A timer rather than requestAnimationFrame: rAF stalls in background tabs and on
    // throttled phones, which left the bar at ~20% while the label already read 100%.
    function tick(){
      var elapsed = Date.now() - start;
      var timeProgress = Math.min(1, elapsed / MIN_DURATION);
      // the bar tops out at 92% until the page has actually loaded
      setProgress(pageLoaded ? timeProgress : Math.min(timeProgress, 0.92));
      if (pageLoaded && elapsed >= MIN_DURATION) reveal();
    }
    ticker = setInterval(tick, 40);
    tick();

    // never strand the visitor behind the loader if `load` somehow doesn't fire
    setTimeout(reveal, 6000);
  }

  // Header scroll state
  var header = document.getElementById('header');
  if (header){
    function onScroll(){
      if (window.scrollY > 20) header.classList.add('is-scrolled');
      else header.classList.remove('is-scrolled');
    }
    document.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Mobile nav toggle
  var burger = document.getElementById('burger');
  var mobileNav = document.getElementById('mobileNav');
  function closeNav(){
    burger.classList.remove('is-active');
    mobileNav.classList.remove('is-open');
    document.body.style.overflow = '';
  }
  if (burger && mobileNav){
    burger.addEventListener('click', function(){
      var isOpen = mobileNav.classList.toggle('is-open');
      burger.classList.toggle('is-active', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
    mobileNav.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', closeNav);
    });

    // tapping the empty space around the links closes the menu; the links and the
    // button handle their own clicks, so only the panel itself counts as "outside"
    mobileNav.addEventListener('click', function(e){
      if (e.target === mobileNav) closeNav();
    });

    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) closeNav();
    });
  }

  // Scroll reveal — replays both on the way down AND on the way back up,
  // so the page reads as a sequence every time you pass through it, not a one-shot intro.
  var revealEls = document.querySelectorAll('.reveal');

  var staggerGroups = document.querySelectorAll('.about__cards, .cta-block__stats');
  staggerGroups.forEach(function(group){
    var items = group.querySelectorAll(':scope > .reveal, :scope > .cta-stat');
    items.forEach(function(el, i){
      if (!el.style.getPropertyValue('--d')){
        el.style.setProperty('--d', (i * 0.12) + 's');
      }
    });
  });

  // Whatever is already on screen when the page opens is shown straight away
  // (with its usual fade-in), so a case page never opens as a blank dark screen
  // while it waits for the observer's first callback.
  revealEls.forEach(function(el){
    if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-visible');
  });

  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function(el){ io.observe(el); });
  } else {
    revealEls.forEach(function(el){ el.classList.add('is-visible'); });
  }

  // Pointer effects (glow + orb) are for mice only. On a touch screen they
  // never show anything, but the rAF loop and the mousemove handlers still run
  // and cost frames and battery, so they are not wired up at all there.
  var hasMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Mouse-follow glow
  var glow = document.getElementById('mouseGlow');
  if (glow && !hasMouse){
    glow.remove();
    glow = null;
  }
  if (glow){
    var glowActive = false;
    document.addEventListener('mousemove', function(e){
      glow.style.setProperty('--mx', e.clientX + 'px');
      glow.style.setProperty('--my', e.clientY + 'px');
      if (!glowActive){ glow.classList.add('is-active'); glowActive = true; }
    }, { passive: true });
    document.addEventListener('mouseleave', function(){
      glow.classList.remove('is-active');
      glowActive = false;
    });
  }

  // Trailing orb — eases toward the pointer, and only shows over the flat-ground
  // sections, since the grid already carries the background elsewhere.
  var orb = document.getElementById('cursorOrb');
  var flatSections = document.querySelectorAll('.about-section, .work-section, .why-section');

  if (orb && !hasMouse){
    orb.remove();
    orb = null;
  }

  if (orb && flatSections.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    var targetX = window.innerWidth / 2, targetY = window.innerHeight / 2;
    var orbX = targetX, orbY = targetY;
    var pointerSeen = false;

    document.addEventListener('mousemove', function(e){
      targetX = e.clientX;
      targetY = e.clientY;
      pointerSeen = true;
    }, { passive: true });

    // Section bounds are read on scroll/resize instead of every frame —
    // getBoundingClientRect in the rAF loop forces a layout 60 times a second.
    var flatBounds = [];
    function measureFlat(){
      flatBounds.length = 0;
      for (var i = 0; i < flatSections.length; i++){
        var r = flatSections[i].getBoundingClientRect();
        flatBounds.push([r.top, r.bottom]);
      }
    }
    measureFlat();
    document.addEventListener('scroll', measureFlat, { passive: true });
    window.addEventListener('resize', measureFlat);

    function overFlatSection(){
      for (var i = 0; i < flatBounds.length; i++){
        if (targetY >= flatBounds[i][0] && targetY <= flatBounds[i][1]) return true;
      }
      return false;
    }

    // the orb grows and turns accent over anything clickable. This tracks mousemove
    // rather than mouseover/out, so leaving a link back onto the page clears it too.
    var hot = false;
    document.addEventListener('mousemove', function(e){
      var next = !!(e.target.closest && e.target.closest('a, button, .work-card, .why-row'));
      if (next !== hot){
        hot = next;
        orb.classList.toggle('is-hot', hot);
      }
    }, { passive: true });

    // The loop parks itself once the orb has caught up and nothing is easing,
    // instead of burning a frame forever; any pointer move wakes it again.
    var scale = 1;
    var running = false;

    function follow(){
      orbX += (targetX - orbX) * 0.22;
      orbY += (targetY - orbY) * 0.22;

      var wanted = hot ? 1.5 : 1;
      scale += (wanted - scale) * 0.18;

      orb.style.transform = 'translate(' + orbX + 'px,' + orbY + 'px) scale(' + scale + ')';

      var visible = pointerSeen && overFlatSection();
      orb.classList.toggle('is-active', visible);
      // the orb replaces the ambient glow on these sections — running both is muddy
      if (glow) glow.classList.toggle('is-muted', visible);

      var settled = Math.abs(targetX - orbX) < 0.5 &&
                    Math.abs(targetY - orbY) < 0.5 &&
                    Math.abs(wanted - scale) < 0.01;

      if (settled){ running = false; return; }
      requestAnimationFrame(follow);
    }

    function wake(){
      if (running) return;
      running = true;
      requestAnimationFrame(follow);
    }

    document.addEventListener('mousemove', wake, { passive: true });
    document.addEventListener('scroll', wake, { passive: true });
    wake();

    document.addEventListener('mouseleave', function(){
      pointerSeen = false;
      orb.classList.remove('is-active');
      wake();
    });
  }

  // Process — trunk-line timeline. The trunk fills as you scroll past it,
  // and each step lights up its dot once it has scrolled into view (reveal handles the card itself).
  var processTimeline = document.querySelector('.process-timeline');
  var processTrunkFill = document.getElementById('processTrunkFill');
  var processSteps = document.querySelectorAll('.process-step');

  if (processTimeline && processTrunkFill){
    function updateTrunk(){
      var rect = processTimeline.getBoundingClientRect();
      var viewportMid = window.innerHeight * 0.7;
      var total = rect.height;
      if (total <= 0) return;
      var filled = viewportMid - rect.top;
      var progress = Math.min(1, Math.max(0, filled / total));
      processTrunkFill.style.transform = 'scaleY(' + progress + ')';
    }
    document.addEventListener('scroll', updateTrunk, { passive: true });
    window.addEventListener('resize', updateTrunk);
    updateTrunk();
  }

  if ('IntersectionObserver' in window && processSteps.length){
    var stepIo = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
    }, { threshold: 0.3, rootMargin: '0px 0px -80px 0px' });
    processSteps.forEach(function(el){ stepIo.observe(el); });
  } else {
    processSteps.forEach(function(el){ el.classList.add('is-visible'); });
  }

  // Portfolio filter — client work and concepts share the grid, so the tabs
  // keep a visitor from reading a concept as a paid project.
  var workTabs = document.querySelectorAll('.work-tab');
  var workCards = document.querySelectorAll('.work-card[data-kind]');

  if (workTabs.length && workCards.length){
    workTabs.forEach(function(tab){
      tab.addEventListener('click', function(){
        var filter = tab.getAttribute('data-filter');

        workTabs.forEach(function(t){
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });

        workCards.forEach(function(card){
          card.hidden = filter !== 'all' && card.getAttribute('data-kind') !== filter;
        });
      });
    });
  }

  // Carousels — a card opens the lightbox and pages through that set's slides.
  // Slide files follow img/carousels/<slug>-NN.webp, so only the slug and the
  // count live in the markup.
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCounter = document.getElementById('lightboxCounter');
  var socialCards = document.querySelectorAll('.social-card');

  if (lightbox && lightboxImg && socialCards.length){
    var lbSlug = '';
    var lbCount = 0;
    var lbIndex = 0;
    var lbOpener = null;

    function pad(n){ return n < 10 ? '0' + n : String(n); }

    function showSlide(i){
      // wrap around, so the arrows never dead-end
      lbIndex = (i + lbCount) % lbCount;
      lightboxImg.src = 'img/carousels/' + lbSlug + '-' + pad(lbIndex + 1) + '.webp';
      lightboxImg.alt = 'Слайд ' + (lbIndex + 1) + ' из ' + lbCount;
      lightboxCounter.textContent = (lbIndex + 1) + ' / ' + lbCount;
    }

    function preloadNeighbours(){
      [lbIndex + 1, lbIndex - 1].forEach(function(n){
        var i = (n + lbCount) % lbCount;
        var img = new Image();
        img.src = 'img/carousels/' + lbSlug + '-' + pad(i + 1) + '.webp';
      });
    }

    var lbScrollY = 0;

    function openLightbox(card){
      lbSlug = card.getAttribute('data-carousel');
      lbCount = parseInt(card.getAttribute('data-count'), 10) || 0;
      if (!lbSlug || !lbCount) return;
      lbOpener = card;
      showSlide(0);
      lightbox.hidden = false;

      // overflow:hidden alone lets the page jump to the top on phones, so the
      // body is pinned at the current offset and restored on close
      lbScrollY = window.scrollY;
      document.body.style.top = (-lbScrollY) + 'px';
      document.body.classList.add('lb-open');

      preloadNeighbours();
    }

    function closeLightbox(){
      lightbox.hidden = true;
      document.body.classList.remove('lb-open');
      document.body.style.top = '';
      window.scrollTo(0, lbScrollY);
      lightboxImg.removeAttribute('src');
      // send focus back where it came from, or the page jumps to the top
      if (lbOpener) lbOpener.focus();
      lbOpener = null;
    }

    function step(delta){
      showSlide(lbIndex + delta);
      preloadNeighbours();
    }

    socialCards.forEach(function(card){
      card.addEventListener('click', function(){ openLightbox(card); });
    });

    lightbox.addEventListener('click', function(e){
      if (e.target.hasAttribute('data-lb-close')) { closeLightbox(); return; }
      if (e.target.hasAttribute('data-lb-prev'))  { step(-1); return; }
      if (e.target.hasAttribute('data-lb-next'))  { step(1); }
    });

    document.addEventListener('keydown', function(e){
      if (lightbox.hidden) return;
      if (e.key === 'Escape')     closeLightbox();
      if (e.key === 'ArrowLeft')  step(-1);
      if (e.key === 'ArrowRight') step(1);
    });

    // swipe on touch, since the arrows sit under the slide on a phone
    var touchX = null;
    lightbox.addEventListener('touchstart', function(e){
      touchX = e.changedTouches[0].clientX;
    }, { passive: true });
    lightbox.addEventListener('touchend', function(e){
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
      touchX = null;
    }, { passive: true });
  }

})();
