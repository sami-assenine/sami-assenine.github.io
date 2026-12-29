/* ==========================================================================
   Sami Assenine — Personal website
   Interactions (vanilla JavaScript, no dependencies, no build step)
   --------------------------------------------------------------------------
   Everything here is progressive enhancement: the page remains fully
   readable and navigable when JavaScript is unavailable or reduced motion
   is requested.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Shared helpers & environment checks
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = motionQuery.matches;

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

  /* Keep the motion preference in sync if the visitor changes it live. */
  const onMotionChange = (event) => {
    reduceMotion = event.matches;
  };
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onMotionChange);
  }

  /* Respect a user's reduced-motion setting: never auto-focus on open, etc. */
  const focusWithoutScroll = (element) => {
    if (!element) return;
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      element.focus();
    }
  };

  const supportsInert = 'inert' in HTMLElement.prototype;
  const setInert = (element, state) => {
    if (!element) return;
    if (supportsInert) {
      element.inert = state;
    } else if (state) {
      element.setAttribute('inert', '');
    } else {
      element.removeAttribute('inert');
    }
  };

  const siteHeader = $('#site-header');
  const navToggle = $('.nav-toggle');
  const mobileMenu = $('#mobile-menu');
  const backToTop = $('.back-to-top');

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */
  $$('[data-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });

  /* ------------------------------------------------------------------------
     Sticky header, back-to-top visibility & active navigation link
     ------------------------------------------------------------------------ */
  const primaryLinks = $$('.primary-nav a[href^="#"]');
  const spySections = primaryLinks
    .map((link) => {
      const id = link.getAttribute('href').slice(1);
      return { id, link, section: document.getElementById(id) };
    })
    .filter((entry) => entry.section);

  /**
   * Highlight the navigation item for the section currently under the
   * reading line (just below the fixed header). Uses a geometric probe so it
   * also works for very tall or very short sections.
   */
  const updateActiveNav = () => {
    if (!spySections.length) return;

    let activeId = null;
    const headerHeight = siteHeader ? siteHeader.offsetHeight : 0;
    const probe = headerHeight + window.innerHeight * 0.28;

    for (const entry of spySections) {
      const rect = entry.section.getBoundingClientRect();
      if (rect.top <= probe && rect.bottom > probe) {
        activeId = entry.id;
        break;
      }
    }

    // Fallback: at the very bottom of the page, mark the last section active.
    const scrollBottom = window.scrollY + window.innerHeight;
    if (!activeId && scrollBottom >= document.documentElement.scrollHeight - 4) {
      activeId = spySections[spySections.length - 1].id;
    }

    for (const entry of spySections) {
      const isActive = entry.id === activeId;
      entry.link.classList.toggle('is-active', isActive);
      if (isActive) {
        entry.link.setAttribute('aria-current', 'location');
      } else {
        entry.link.removeAttribute('aria-current');
      }
    }
  };

  let scrollTicking = false;
  const onScrollFrame = () => {
    const y = window.scrollY || window.pageYOffset || 0;

    if (siteHeader) siteHeader.classList.toggle('is-scrolled', y > 24);
    if (backToTop) backToTop.classList.toggle('is-visible', y > 640);
    updateActiveNav();

    scrollTicking = false;
  };

  const requestScrollUpdate = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(onScrollFrame);
  };

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  onScrollFrame();

  /* ------------------------------------------------------------------------
     Mobile / tablet menu
     ------------------------------------------------------------------------ */
  let menuOpen = false;
  const desktopQuery = window.matchMedia('(min-width: 1120px)');
  const menuBackground = [
    $('#main'),
    $('.site-footer'),
    backToTop,
    $('.brand'),
    $('.primary-nav'),
    $('.nav-cv'),
  ].filter(Boolean);

  /* Elements that can receive focus while the overlay is open. */
  const getMenuFocusable = () => {
    if (!mobileMenu || !navToggle) return [];
    const selector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [navToggle, ...$$(selector, mobileMenu)].filter(
      (el) => el.getClientRects().length > 0
    );
  };

  const openMenu = () => {
    if (!mobileMenu || !navToggle || menuOpen) return;
    menuOpen = true;

    mobileMenu.classList.add('is-open');
    mobileMenu.removeAttribute('inert');
    mobileMenu.setAttribute('aria-hidden', 'false');
    document.body.classList.add('menu-open');
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', 'Close menu');

    menuBackground.forEach((el) => setInert(el, true));

    // Make sure the header stays above the overlay once it is inert.
    if (siteHeader) siteHeader.classList.add('is-menu-open');
  };

  const closeMenu = (returnFocus) => {
    if (!mobileMenu || !navToggle || !menuOpen) return;
    menuOpen = false;

    mobileMenu.classList.remove('is-open');
    mobileMenu.setAttribute('inert', '');
    mobileMenu.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('menu-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open menu');

    menuBackground.forEach((el) => setInert(el, false));
    if (siteHeader) siteHeader.classList.remove('is-menu-open');

    if (returnFocus !== false) focusWithoutScroll(navToggle);
  };

  if (mobileMenu && navToggle) {
    // Closed overlay is hidden from assistive technology and keyboard users.
    mobileMenu.setAttribute('inert', '');
    mobileMenu.setAttribute('aria-hidden', 'true');

    navToggle.addEventListener('click', () => {
      if (menuOpen) {
        closeMenu(true);
      } else {
        openMenu();
      }
    });

    // Close after choosing a destination. Focus moves to the destination
    // section (not back to the toggle) so keyboard users continue from there.
    $$('a[href^="#"]', mobileMenu).forEach((link) => {
      link.addEventListener('click', () => {
        const targetId = link.getAttribute('href').slice(1);
        const destination = targetId ? document.getElementById(targetId) : null;
        closeMenu(false);

        if (destination) {
          window.requestAnimationFrame(() => {
            if (!destination.hasAttribute('tabindex')) {
              destination.setAttribute('tabindex', '-1');
            }
            focusWithoutScroll(destination);
          });
        }
      });
    });

    // Trap keyboard focus inside the open overlay and support Escape.
    document.addEventListener('keydown', (event) => {
      if (!menuOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getMenuFocusable();
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !focusable.includes(active)) {
          event.preventDefault();
          focusWithoutScroll(last);
        }
      } else if (active === last) {
        event.preventDefault();
        focusWithoutScroll(first);
      } else if (!focusable.includes(active)) {
        event.preventDefault();
        focusWithoutScroll(first);
      }
    });

    const handleDesktopChange = (event) => {
      if (event.matches) closeMenu(false);
    };
    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', handleDesktopChange);
    } else if (typeof desktopQuery.addListener === 'function') {
      desktopQuery.addListener(handleDesktopChange);
    }
  }

  /* ------------------------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------------------------ */
  const initReveal = () => {
    const revealItems = $$('.reveal');
    if (!revealItems.length) return;

    // No IntersectionObserver or reduced motion: leave everything visible.
    if (!('IntersectionObserver' in window) || reduceMotion) return;

    root.classList.add('reveal-ready');

    // Small, capped stagger for cards that share a grid/row.
    const groups = $$(
      '.projects-grid, .skills-grid, .teaching-grid, .pub-list, .contact-links, .ref-grid, .edu-list'
    );
    groups.forEach((group) => {
      $$('.reveal', group).forEach((item, index) => {
        item.style.setProperty('--reveal-delay', Math.min(index, 5) * 70 + 'ms');
      });
    });

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -7% 0px' }
    );

    revealItems.forEach((item) => {
      // Anything already inside the first viewport reveals right away.
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        item.classList.add('is-visible');
      } else {
        observer.observe(item);
      }
    });
  };

  /* ------------------------------------------------------------------------
     Animated impact counters
     ------------------------------------------------------------------------ */
  const initCounters = () => {
    const counters = $$('.impact-val[data-count]');
    if (!counters.length) return;

    // With reduced motion (or no rAF) the static HTML values are final.
    if (reduceMotion || typeof window.requestAnimationFrame !== 'function') return;

    const targets = counters.map((node) => {
      const parsed = Number(node.dataset.count);
      return Number.isFinite(parsed) ? parsed : 0;
    });

    // Screen readers get one hidden, complete value (">80%", "5+"…); the
    // animated digits themselves are hidden from the accessibility tree.
    counters.forEach((node) => {
      const wrapper = node.closest('.impact-num');
      if (!wrapper) return;

      const finalText = wrapper.textContent.replace(/\s+/g, ' ').trim();
      wrapper.setAttribute('aria-hidden', 'true');

      const accessibleValue = document.createElement('span');
      accessibleValue.className = 'visually-hidden';
      accessibleValue.textContent = finalText;
      wrapper.insertAdjacentElement('afterend', accessibleValue);
    });

    counters.forEach((node) => {
      node.textContent = '0';
    });

    let started = false;
    const duration = 1450; // ms per number
    const stagger = 90; // ms between numbers

    const run = () => {
      if (started) return;
      started = true;

      const startTime = performance.now();
      const totalDuration = duration + (counters.length - 1) * stagger;

      const tick = (now) => {
        const elapsed = now - startTime;

        counters.forEach((node, index) => {
          const progress = Math.min(Math.max((elapsed - index * stagger) / duration, 0), 1);
          // easeOutCubic — quick start, gentle landing
          const eased = 1 - Math.pow(1 - progress, 3);
          node.textContent = String(Math.round(targets[index] * eased));
        });

        if (elapsed < totalDuration) {
          window.requestAnimationFrame(tick);
        } else {
          counters.forEach((node, index) => {
            node.textContent = String(targets[index]);
          });
        }
      };

      window.requestAnimationFrame(tick);
    };

    const impactGrid = $('.impact-grid') || counters[0].closest('section');
    if (!impactGrid) {
      run();
      return;
    }

    if (!('IntersectionObserver' in window)) {
      run();
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          run();
          obs.disconnect();
        });
      },
      { threshold: 0.25 }
    );
    observer.observe(impactGrid);

    // If the visitor switches on reduced motion mid-visit, jump to final values.
    const finishForReducedMotion = (event) => {
      if (!event.matches) return;
      counters.forEach((node, index) => {
        node.textContent = String(targets[index]);
      });
    };
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', finishForReducedMotion);
    }
  };

  /* ------------------------------------------------------------------------
     Copy-to-clipboard for e-mail addresses
     ------------------------------------------------------------------------ */
  const initCopyButtons = () => {
    const buttons = $$('.copy-btn[data-copy]');
    const liveRegion = $('#copy-status');
    if (!buttons.length) return;

    if (liveRegion) liveRegion.setAttribute('aria-atomic', 'true');

    let resetTimer;

    const copyText = async (text) => {
      // Preferred modern API (requires a secure context: HTTPS or localhost).
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (error) {
          // Permission denied or unavailable: fall through to the fallback.
        }
      }

      // Legacy fallback for non-secure contexts or older browsers.
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.setAttribute('aria-hidden', 'true');
      helper.style.position = 'fixed';
      helper.style.top = '0';
      helper.style.left = '-9999px';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();

      let succeeded = false;
      try {
        succeeded = document.execCommand('copy');
      } catch (error) {
        succeeded = false;
      }
      helper.remove();
      return succeeded;
    };

    const resetButton = (button) => {
      button.classList.remove('is-copied');
      const label = $('.copy-text', button);
      if (label) label.textContent = 'Copy';
      const originalLabel = button.dataset.originalLabel;
      if (originalLabel) button.setAttribute('aria-label', originalLabel);
    };

    buttons.forEach((button) => {
      button.dataset.originalLabel = button.getAttribute('aria-label') || 'Copy email address';

      button.addEventListener('click', async () => {
        const value = button.dataset.copy || '';
        if (!value) return;

        const succeeded = await copyText(value);

        if (!succeeded) {
          if (liveRegion) {
            liveRegion.textContent = 'Copy failed. Please select and copy the address manually.';
          }
          return;
        }

        // Only one button shows the "Copied" state at a time.
        buttons.forEach((other) => {
          if (other !== button) resetButton(other);
        });

        window.clearTimeout(resetTimer);
        button.classList.add('is-copied');
        const label = $('.copy-text', button);
        if (label) label.textContent = 'Copied';
        button.setAttribute('aria-label', 'Copied ' + value + ' to clipboard');

        if (liveRegion) {
          liveRegion.textContent = 'Copied ' + value + ' to clipboard.';
        }

        resetTimer = window.setTimeout(() => {
          resetButton(button);
          if (liveRegion) liveRegion.textContent = '';
        }, 2200);
      });
    });
  };

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  const boot = () => {
    initReveal();
    initCounters();
    initCopyButtons();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
