(() => {
  // Single place to set public contact details — replace the placeholders with your real numbers.
  const EMAIL = 'elora.hq25@gmail.com';
  const PHONE = '+234 903 654 0045';
  const PHONE_DIGITS = '2349036540045'; // digits only, for tel: and wa.me links
  const d = document;
  d.documentElement.classList.add('js');
  d.querySelectorAll('[data-email]').forEach(e => (e.textContent = EMAIL));
  d.querySelectorAll('[data-phone]').forEach(e => (e.textContent = PHONE));
  d.querySelectorAll('[data-tel]').forEach(a => (a.href = 'tel:' + PHONE_DIGITS));
  d.querySelectorAll('[data-wa]').forEach(a => { const msg = a.dataset.waMsg; a.href = 'https://wa.me/' + PHONE_DIGITS + (msg ? '?text=' + encodeURIComponent(msg) : ''); });
  d.querySelectorAll('[data-mail]').forEach(a => {
    const s = a.dataset.mail;
    a.href = 'mailto:' + EMAIL + (s ? '?subject=' + encodeURIComponent(s) : '');
  });
  const yr = d.getElementById('yr'); if (yr) yr.textContent = new Date().getFullYear();

  // Founder portrait: reveal the placeholder when no photograph has been added yet.
  const portrait = d.querySelector('.portrait-frame img');
  if (portrait) {
    const showFallback = () => portrait.classList.add('is-missing');
    if (portrait.complete && portrait.naturalWidth === 0) showFallback();
    portrait.addEventListener('error', showFallback, { once: true });
  }

  // FAQ accordion (accessible, animated height)
  const faqBtns = Array.from(d.querySelectorAll('.faq-btn'));
  const setFaq = (btn, open) => {
    const panel = d.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    btn.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));
  };
  const closeAllFaq = (except) => faqBtns.forEach(b => { if (b !== except) setFaq(b, false); });
  faqBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      const opening = btn.getAttribute('aria-expanded') !== 'true';
      closeAllFaq(btn);
      setFaq(btn, opening);
    });
    btn.addEventListener('keydown', (e) => {
      let j = -1;
      if (e.key === 'ArrowDown') j = (i + 1) % faqBtns.length;
      else if (e.key === 'ArrowUp') j = (i - 1 + faqBtns.length) % faqBtns.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = faqBtns.length - 1;
      if (j > -1) { e.preventDefault(); faqBtns[j].focus(); }
    });
  });

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduceMotion) {
    d.querySelectorAll('[data-split]').forEach(el => {
      const label = el.textContent.trim();
      const heroish = !!el.closest('.hero, .page-hero');
      // Limit split animation to hero/page titles to reduce main-thread work and LCP/TBT impact.
      if (!heroish) return;
      el.setAttribute('aria-label', label);
      const words = label.split(/\s+/);
      el.innerHTML = words.map((w, i) =>
        `<span class="w" aria-hidden="true"><i style="--d:${Math.min(i * 55, 440)}ms">${w}</i></span>`).join(' ');
    });
  }

  const revealItems = d.querySelectorAll('[data-split],.rv');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach(e => e.classList.add('in'));
  } else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach(e => io.observe(e));
  }

  const nav = d.querySelector('.nav'), burger = d.querySelector('.burger'), menu = d.getElementById('menu');
  const syncMenu = () => {
    if (!menu) return;
    const mobile = window.matchMedia('(max-width:899px)').matches;
    const open = nav && nav.classList.contains('open');
    if (mobile) {
      menu.setAttribute('aria-hidden', String(!open));
      if ('inert' in menu) menu.inert = !open;
    } else {
      menu.removeAttribute('aria-hidden');
      if ('inert' in menu) menu.inert = false;
    }
  };
  const close = () => { nav.classList.remove('open'); burger?.setAttribute('aria-expanded', 'false'); syncMenu(); };
  burger?.addEventListener('click', () => { nav.classList.toggle('open'); burger.setAttribute('aria-expanded', nav.classList.contains('open')); syncMenu(); if (nav.classList.contains('open')) { const first = menu && menu.querySelector('a'); first && first.focus(); } });
  d.querySelectorAll('#menu a').forEach(a => a.addEventListener('click', close));
  addEventListener('keydown', e => { if (e.key === 'Escape') { close(); burger && burger.focus(); } });
  addEventListener('resize', syncMenu);
  syncMenu();

  // Contact enquiry form (real submission to /api/contact)
  const form = d.getElementById('enquiry-form');
  const status = d.getElementById('contact-status');
  const submitBtn = d.getElementById('contact-submit');
  const startedAt = Date.now();
  const setStatus = (kind, title, msg) => {
    if (!status) return;
    status.hidden = false;
    status.className = 'form-status ' + kind;
    status.innerHTML = '<span class="status-title">' + title + '</span>' + msg;
  };
  const clearStatus = () => { if (status) { status.hidden = true; status.className = 'form-status'; status.textContent = ''; } };
  const fieldError = (name, msg) => {
    const err = d.getElementById('err-' + name);
    const input = form && form.elements.namedItem(name);
    if (err) err.textContent = msg || '';
    if (input && input.setAttribute) {
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
  };
  const clearErrors = () => ['name','email','company','enquiryType','subject','message'].forEach(n => fieldError(n, ''));
  const emailOk = (v) => /^[^s@]+@[^s@]+.[^s@]+$/.test(v);

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();
      clearStatus();

      const data = {
        name: String(form.name.value || '').trim(),
        email: String(form.email.value || '').trim(),
        company: String(form.company.value || '').trim(),
        enquiryType: String(form.enquiryType.value || '').trim(),
        subject: String(form.subject.value || '').trim(),
        message: String(form.message.value || '').trim(),
        website: String((form.website && form.website.value) || '').trim(), // honeypot
        formStartedAt: startedAt
      };

      let bad = false;
      if (!data.name || data.name.length < 2) { fieldError('name', 'Please enter your full name.'); bad = true; }
      if (!data.email) { fieldError('email', 'Please enter your email address.'); bad = true; }
      else if (!emailOk(data.email)) { fieldError('email', 'Please enter a valid email address.'); bad = true; }
      if (!data.enquiryType) { fieldError('enquiryType', 'Please select an enquiry type.'); bad = true; }
      if (!data.subject || data.subject.length < 4) { fieldError('subject', 'Please enter a clearer subject.'); bad = true; }
      if (!data.message || data.message.length < 20) { fieldError('message', 'Please add a bit more detail so we can understand your enquiry (at least 20 characters).'); bad = true; }
      if (bad) {
        setStatus('error', 'Please check the form.', 'A few details need your attention before we can send your enquiry.');
        if (status) { status.setAttribute('tabindex','-1'); status.focus(); }
        const first = form.querySelector('[aria-invalid="true"]');
        if (first && first.focus) first.focus();
        return;
      }

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending?'; }
      setStatus('info', 'Sending your enquiry?', 'Please keep this page open for a moment.');

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.ok) {
          if (out.errors && typeof out.errors === 'object') {
            Object.keys(out.errors).forEach(k => fieldError(k, out.errors[k]));
          }
          throw new Error(out.error || 'We could not send your enquiry right now.');
        }
        form.reset();
        clearErrors();
        setStatus('success', 'Thank you for reaching out to ELORA.', "Your enquiry has been received. We'll review your message and get back to you through the contact details you provided.");
        if (status) { status.setAttribute('tabindex','-1'); status.focus(); }
      } catch (err) {
        const msg = (err && err.message) ? err.message : 'Something went wrong while sending your enquiry.';
        const offline = !navigator.onLine;
        setStatus('error', offline ? 'You appear to be offline.' : 'Your enquiry could not be sent.', (offline ? 'Please check your connection and try again, or email us directly at ' : msg + ' You can also email us directly at ') + '<a data-mail href="mailto:' + EMAIL + '"><span data-email>' + EMAIL + '</span></a>.');
        if (status) { status.setAttribute('tabindex','-1'); status.focus(); }
        // re-bind email link inside status
        status.querySelectorAll('[data-email]').forEach(e => (e.textContent = EMAIL));
        status.querySelectorAll('[data-mail]').forEach(a => { a.href = 'mailto:' + EMAIL; });
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send enquiry'; }
      }
    });
  }

  const progress = d.querySelector('.progress');
  const onScroll = () => {
    nav.classList.toggle('sc', scrollY > 40);
    const max = d.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, scrollY / max) : 0) + ')';
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
