/* TandZ public site: traffic tracking beacon + project enquiry form -> backend API. */
(() => {
  'use strict';
  const API_BASE = 'https://backend-ten-mauve-26.vercel.app';

  function visitorId() {
    let id = null;
    try { id = localStorage.getItem('tz_visitor_id'); } catch (_) {}
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      try { localStorage.setItem('tz_visitor_id', id); } catch (_) {}
    }
    return id;
  }

  function trackVisit() {
    const payload = {
      page_path: location.pathname || '/',
      referrer: document.referrer || null,
      visitor_id: visitorId(),
    };
    try {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`${API_BASE}/api/tracking/visit`, blob);
      } else {
        fetch(`${API_BASE}/api/tracking/visit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      }
    } catch (_) {}
  }

  function val(form, name) {
    const el = form.elements[name] || form.querySelector(`[name="${name}"]`);
    return el ? String(el.value || '').trim() : '';
  }

  function setFormState(form, state) {
    const wrap = form.closest('.w-form') || form.parentElement;
    if (!wrap) return;
    const done = wrap.querySelector('.w-form-done');
    const fail = wrap.querySelector('.w-form-fail');
    if (state === 'success') {
      form.style.display = 'none';
      if (done) done.style.display = 'block';
      if (fail) fail.style.display = 'none';
    } else if (state === 'error') {
      if (done) done.style.display = 'none';
      if (fail) fail.style.display = 'block';
      const btn = form.querySelector('[type="submit"],.w-button');
      if (btn) btn.disabled = false;
    } else {
      if (done) done.style.display = 'none';
      if (fail) fail.style.display = 'none';
    }
  }

  async function submitEnquiry(form) {
    const fd = new FormData(form);
    const comments = val(form, 'Additional-Comments');
    const details = [];
    const fields = {
      'Project Address': val(form, 'Project-Address'),
      State: val(form, 'State'),
      Postcode: val(form, 'Post-Code'),
      'Owner Builder': val(form, 'Owner-Builder'),
      'Completion Date': val(form, 'Required-Completion-Date'),
      'Inspiration Link': val(form, 'Inspiration-Files-Link'),
      'Referral Source': val(form, 'Referral-Source'),
    };
    Object.entries(fields).forEach(([k, v]) => { if (v) details.push(`${k}: ${v}`); });

    const turnstileToken = fd.get('cf-turnstile-response') || '';
    const body = {
      name: val(form, 'name'),
      email: val(form, 'email'),
      phone: val(form, 'Phone') || null,
      service_interest: val(form, 'Enquiry-Type') || null,
      budget: val(form, 'Project-Budget') || null,
      subject: 'Project Enquiry',
      message: [comments, details.join('\n')].filter(Boolean).join('\n\n') || 'Project enquiry submitted via website form.',
      metadata: {
        source_page: location.pathname,
        enquiry_type: val(form, 'Enquiry-Type'),
        owner_builder: val(form, 'Owner-Builder'),
        project_budget: val(form, 'Project-Budget'),
        project_address: val(form, 'Project-Address'),
        state: val(form, 'State'),
        postcode: val(form, 'Post-Code'),
        required_completion_date: val(form, 'Required-Completion-Date'),
        inspiration_link: val(form, 'Inspiration-Files-Link'),
        referral_source: val(form, 'Referral-Source'),
        turnstile_token: turnstileToken || undefined,
      },
    };

    const response = await fetch(`${API_BASE}/api/forms/enquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || `Submission failed (${response.status})`);
    }
  }

  function onSubmitCapture(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id !== 'contact-form' && !form.classList.contains('contact-form')) return;

    // Stop Webflow's own form handler from also submitting this form.
    event.preventDefault();
    event.stopPropagation();

    const submitBtn = form.querySelector('[type="submit"],.w-button');
    if (submitBtn) submitBtn.disabled = true;
    setFormState(form, 'sending');

    submitEnquiry(form)
      .then(() => setFormState(form, 'success'))
      .catch((err) => {
        console.error('TandZ enquiry submission failed:', err);
        setFormState(form, 'error');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', trackVisit, { once: true });
  } else {
    trackVisit();
  }
  document.addEventListener('submit', onSubmitCapture, true);
})();
