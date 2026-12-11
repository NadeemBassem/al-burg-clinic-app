/* ui.js — rendering helpers, icons, modal, toast, delegation. */
(function (root) {
  'use strict';
  var C = root.Core;

  var PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    receipt: '<path d="M4 2.5h16v19l-3-2-3 2-2-2-2 2-3-2-3 2z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/>',
    box: '<path d="M21 8v10.5a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 18.5V8"/><path d="m3.3 7 8.7-5 8.7 5-8.7 5z"/><path d="M12 22V12"/>',
    tag: '<path d="M20.6 13.4 12 22l-9-9V3h10z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.4L3 21l2.1-5.3A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 9.5c0 3 2.5 5.5 5.5 5.5"/>',
    download: '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M20 12V8a2 2 0 0 0-2-2H5a2 2 0 0 1 0-4h13"/><path d="M3 6v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/><path d="M17 12h5v4h-5a2 2 0 0 1 0-4z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l3-4 3 3 4-6"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    stethoscope: '<path d="M5 3v6a4 4 0 0 0 8 0V3"/><path d="M9 13v3a5 5 0 0 0 10 0v-2"/><circle cx="19" cy="11" r="2"/>',
    queue: '<path d="M4 6h10M4 12h10M4 18h7"/><circle cx="18" cy="7" r="2.2"/><circle cx="18" cy="16" r="2.2"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="3"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.5A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.5z"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATHS[name] || PATHS.file) + '</svg>';
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var acts = {};
  function action(name, fn) { acts[name] = fn; }

  var forms = {};
  function form(name, fn) { forms[name] = fn; }

  function toast(msg, type) {
    var host = document.getElementById('toast-host');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    var ic = type === 'err' ? 'alert' : type === 'warn' ? 'alert' : type === 'info' ? 'bell' : 'check';
    el.innerHTML = icon(ic) + '<div>' + esc(msg) + '</div>';
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 220);
    }, type === 'err' ? 5200 : 3200);
  }

  var modalStack = [];
  function modal(opts) {
    var host = document.getElementById('modal-host');
    var wrap = document.createElement('div');
    wrap.className = 'modal ' + (opts.size || '');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML =
      '<div class="modal-head"><h3>' + esc(opts.title || '') + '</h3>' +
      '<button class="modal-x" data-close="1" aria-label="إغلاق">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '');
    host.hidden = false;
    host.innerHTML = '';
    host.appendChild(wrap);
    modalStack.push(opts);
    host.onclick = function (e) {
      if (e.target === host || e.target.closest('[data-close]')) closeModal();
    };
    setTimeout(function () {
      var f = wrap.querySelector('input,select,textarea,button.btn');
      if (f && opts.autofocus !== false) f.focus();
    }, 40);
    if (opts.onMount) opts.onMount(wrap);
    return wrap;
  }
  function closeModal() {
    var host = document.getElementById('modal-host');
    host.hidden = true;
    host.innerHTML = '';
    modalStack = [];
  }
  function isModalOpen() { return modalStack.length > 0; }

  function confirmBox(msg, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      modal({
        title: opts.title || 'تأكيد',
        size: 'slim',
        body: '<p style="margin:0">' + esc(msg) + '</p>' + (opts.note ? '<p class="small muted mt2">' + esc(opts.note) + '</p>' : ''),
        footer: '<button class="btn primary" data-confirm="1">' + esc(opts.ok || 'تمام') + '</button>' +
          '<button class="btn ghost" data-close="1">إلغاء</button>',
        onMount: function (w) {
          w.querySelector('[data-confirm]').onclick = function () { closeModal(); resolve(true); };
          w.querySelector('[data-close]').onclick = function () { resolve(false); };
        }
      });
    });
  }

  function badge(label, cls) { return '<span class="badge ' + (cls || 'gray') + '">' + esc(label) + '</span>'; }

  function emptyBox(ic, title, desc, actionHtml) {
    return '<div class="empty">' + icon(ic || 'inbox') +
      '<div class="et">' + esc(title || 'مفيش حاجة هنا') + '</div>' +
      (desc ? '<div class="ed">' + esc(desc) + '</div>' : '') +
      (actionHtml ? '<div class="mt2">' + actionHtml + '</div>' : '') + '</div>';
  }

  function fmtPhone(p) {
    if (!p) return '—';
    var s = String(p).replace(/\D/g, '');
    if (s.indexOf('20') === 0) s = '0' + s.slice(2);
    if (s.length === 11) return s.slice(0, 4) + ' ' + s.slice(4, 7) + ' ' + s.slice(7);
    return s;
  }
  function intlPhone(p) {
    var s = String(p || '').replace(/\D/g, '');
    if (s.indexOf('20') === 0) return s;
    if (s.charAt(0) === '0') return '20' + s.slice(1);
    return s;
  }
  function waLink(phone, text) {
    return 'https://wa.me/' + intlPhone(phone) + '?text=' + encodeURIComponent(text || '');
  }

  function csv(filename, rows) {
    var body = rows.map(function (r) {
      return r.map(function (c) {
        var v = c === null || c === undefined ? '' : String(c);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    }).join('\r\n');
    var blob = new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function initials(name) {
    var parts = String(name || '').replace(/^د\.\s*/, '').trim().split(/\s+/);
    return (parts[0] ? parts[0].charAt(0) : '؟') + (parts[1] ? parts[1].charAt(0) : '');
  }

  function timeAgo(ts) {
    var d = C.now() - ts;
    if (d < 60000) return 'الآن';
    if (d < 3600000) return 'من ' + Math.floor(d / 60000) + ' دقيقة';
    if (d < 86400000) return 'من ' + Math.floor(d / 3600000) + ' ساعة';
    if (d < 604800000) return 'من ' + Math.floor(d / 86400000) + ' يوم';
    return C.fmtDateShort(ts);
  }

  root.UI = {
    icon: icon, esc: esc, action: action, acts: acts, form: form, forms: forms,
    toast: toast, modal: modal, closeModal: closeModal, isModalOpen: isModalOpen, confirm: confirmBox,
    badge: badge, empty: emptyBox, fmtPhone: fmtPhone, intlPhone: intlPhone, waLink: waLink,
    csv: csv, initials: initials, timeAgo: timeAgo
  };
})(typeof window !== 'undefined' ? window : globalThis);
