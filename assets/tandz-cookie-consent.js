(function () {
  'use strict';

  var STORAGE_KEY = 'tz-cookie-consent-v1';
  var CONSENT_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var GTM_ID = 'GTM-PVCJWXXT';
  var bannerId = 'tz-cookie-consent';
  var gtmLoaded = false;

  // Casual-save friction only: keep normal clicks and gallery/lightbox handlers intact.
  document.addEventListener('contextmenu', function (event) {
    if (event.target.closest('img, video')) event.preventDefault();
  }, true);
  document.addEventListener('dragstart', function (event) {
    if (event.target.closest('img, video')) event.preventDefault();
  }, true);

  function readConsent() {
    try {
      var value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (!value || !value.savedAt || Date.now() - value.savedAt > CONSENT_AGE_MS) return null;
      if (value.choice !== 'accepted' && value.choice !== 'rejected') return null;
      return value;
    } catch (error) {
      return null;
    }
  }

  function setGoogleConsent(analyticsAllowed) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    if (!window.__tzConsentDefaultApplied) {
      window.gtag('consent', 'default', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        functionality_storage: 'denied',
        personalization_storage: 'denied',
        security_storage: 'granted'
      });
      window.__tzConsentDefaultApplied = true;
    }
    window.gtag('consent', 'update', {
      analytics_storage: analyticsAllowed ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
  }

  function loadAnalytics() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
    document.head.appendChild(script);
  }

  function removeFirstPartyAnalyticsCookies() {
    var names = document.cookie.split(';').map(function (cookie) {
      return cookie.trim().split('=')[0];
    }).filter(function (name) {
      return /^(_ga|_gid|_gat|_gcl_)/.test(name);
    });
    var domains = ['', '; domain=' + window.location.hostname];
    if (window.location.hostname.endsWith('tzbuildingcy.com')) {
      domains.push('; domain=.tzbuildingcy.com');
    }
    names.forEach(function (name) {
      domains.forEach(function (domain) {
        document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + domain + '; SameSite=Lax';
      });
    });
  }

  function closeBanner() {
    var banner = document.getElementById(bannerId);
    if (banner) banner.remove();
  }

  function saveChoice(choice) {
    var prior = readConsent();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice: choice, savedAt: Date.now() }));
    } catch (error) {
      // The current choice still applies to this page if browser storage is unavailable.
    }

    if (choice === 'accepted') {
      setGoogleConsent(true);
      loadAnalytics();
    } else {
      setGoogleConsent(false);
      removeFirstPartyAnalyticsCookies();
      if (prior && prior.choice === 'accepted' && gtmLoaded) {
        window.setTimeout(function () { window.location.reload(); }, 120);
      }
    }
    closeBanner();
  }

  function openBanner() {
    var existing = document.getElementById(bannerId);
    if (existing) {
      existing.hidden = false;
      var rejectButton = existing.querySelector('[data-consent="reject"]');
      if (rejectButton) rejectButton.focus();
      return;
    }

    var banner = document.createElement('section');
    banner.id = bannerId;
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookie choices');
    banner.innerHTML =
      '<div class="tz-cookie-layout">' +
        '<div class="tz-cookie-copy">' +
          '<strong class="tz-cookie-title">Cookie choices</strong>' +
          '<p>This site uses Google reCAPTCHA to protect the Project Enquiry form. With your permission, Google Analytics measures site visits and selected interactions. You can allow or reject optional analytics. Read our <a href="/privacy-policy/">Privacy Policy</a>.</p>' +
        '</div>' +
        '<div class="tz-cookie-actions">' +
          '<button type="button" data-consent="accept">Allow analytics</button>' +
          '<button type="button" data-consent="reject">Reject optional cookies</button>' +
        '</div>' +
      '</div>';

    banner.addEventListener('click', function (event) {
      var choiceButton = event.target.closest('[data-consent]');
      if (!choiceButton) return;
      saveChoice(choiceButton.getAttribute('data-consent') === 'accept' ? 'accepted' : 'rejected');
    });
    document.body.appendChild(banner);
  }

  function initialize() {
    var consent = readConsent();
    if (consent && consent.choice === 'accepted') {
      setGoogleConsent(true);
      loadAnalytics();
    } else {
      setGoogleConsent(false);
      if (!consent) openBanner();
    }
  }

  document.addEventListener('click', function (event) {
    var settingsLink = event.target.closest('[data-cookie-settings]');
    if (!settingsLink) return;
    event.preventDefault();
    event.stopPropagation();
    openBanner();
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
})();
