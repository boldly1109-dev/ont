/* 온트 사이트 방문 기록 — 개인정보(이름·IP 등)는 보내지 않아요 */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzxq7b4tghc34k3UmYSJVSud8_xigqHY98ZIQA2tRpsAfXk1iyQ3e5I7jEwHtUwKK0l/exec';
  window.ONT_TRACK_ENDPOINT = ENDPOINT;
  if (ENDPOINT.indexOf('script.google.com') < 0) return;
  var host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || location.protocol === 'file:') return;
  var ls = null; try { ls = window.localStorage; } catch (e) {}
  // 비밀 링크(?me=suha-ont)로 한 번 열면 이 기기는 집계에서 빠져요
  try {
    var mq = new URLSearchParams(location.search);
    if (mq.get('me') === 'suha-ont' && ls) {
      ls.setItem('ont_admin', '1');
      mq.delete('me');
      history.replaceState(null, '', location.pathname + (mq.toString() ? '?' + mq : '') + location.hash);
      var tip = function () {
        var t = document.createElement('div');
        t.textContent = '이 기기는 이제 방문 집계에서 빠져요';
        t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;background:#2B2620;color:#FFFDF8;font:600 14px/1.4 Pretendard,sans-serif;padding:12px 18px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.18)';
        document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500);
      };
      if (document.body) tip(); else document.addEventListener('DOMContentLoaded', tip);
    }
  } catch (e) {}
  try { if (ls && ls.getItem('ont_admin') === '1') return; } catch (e) {} // 관리자 본인 방문 제외
  if (/^\/admin/.test(location.pathname)) return;

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  var vid = 'na', sid;
  try { vid = ls.getItem('ont_vid'); if (!vid) { vid = rid(); ls.setItem('ont_vid', vid); } } catch (e) { vid = 'na'; }
  try { sid = sessionStorage.getItem('ont_sid'); if (!sid) { sid = rid(); sessionStorage.setItem('ont_sid', sid); } } catch (e) { sid = rid(); }

  var ua = navigator.userAgent;
  var device = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? '태블릿'
    : /Mobi|Android|iPhone/i.test(ua) ? '모바일' : 'PC';

  // 유입 경로: 세션 첫 페이지 기준으로 한 번 정하고 유지
  var src;
  try { src = sessionStorage.getItem('ont_src'); } catch (e) {}
  if (!src) {
    var q = new URLSearchParams(location.search), utm = q.get('utm_source');
    var ref = document.referrer, rh = '';
    try { rh = ref ? new URL(ref).hostname : ''; } catch (e) {}
    if (utm) src = utm;
    else if (!rh) src = '직접 접속';
    else if (rh === host) src = '사이트 내 이동';
    else if (/instagram/.test(rh)) src = '인스타그램';
    else if (/threads/.test(rh)) src = '스레드';
    else if (/naver/.test(rh)) src = '네이버';
    else if (/google/.test(rh)) src = '구글';
    else if (/daum|kakao/.test(rh)) src = '카카오·다음';
    else if (/facebook|fb\./.test(rh)) src = '페이스북';
    else src = rh.replace(/^www\./, '');
    try { sessionStorage.setItem('ont_src', src); } catch (e) {}
  }

  var path = location.pathname.replace(/index\.html$/, '') || '/';

  function send(type, label, extra) {
    var body = JSON.stringify({ t: type, p: path, l: label || '', v: vid, s: sid, d: device, r: src, x: extra || '' });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=utf-8' }))) return;
    } catch (e) {}
    try { fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }); } catch (e) {}
  }

  send('view', (document.title || '').slice(0, 80));

  function txt(el) { return (el && el.textContent || '').replace(/\s+/g, ' ').trim(); }

  // 섹션 노출: data-track 이 있는 영역 또는 section[id] 가 화면 60% 지점까지 올라오면 1회 기록
  var start = Date.now();
  if ('IntersectionObserver' in window) {
    var seen = {};
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, name = el.getAttribute('data-track') || txt(el.querySelector('h2')) || el.id;
        if (!name || seen[name]) return;
        seen[name] = 1; io.unobserve(el);
        send('section', name.slice(0, 60), Math.round((Date.now() - start) / 1000) + '초');
      });
    }, { rootMargin: '0px 0px -40% 0px' });
    var targets = document.querySelectorAll('[data-track], section[id]');
    for (var i = 0; i < targets.length; i++) io.observe(targets[i]);
  }

  // 클릭: 링크·버튼
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a, button');
    if (!a) return;
    var label = a.getAttribute('data-track-click');
    if (!label) {
      var h = a.querySelector('h3');
      if (h) { var c = h.cloneNode(true); var tags = c.querySelectorAll('.tag'); for (var j = 0; j < tags.length; j++) tags[j].remove(); label = txt(c); }
      else label = txt(a) || a.getAttribute('aria-label') || '';
    }
    if (!label) return;
    send('click', label.slice(0, 60), (a.getAttribute('href') || '').slice(0, 120));
  }, true);

  // 떠날 때: 머문 시간 + 어디까지 스크롤했는지
  var maxDepth = 0;
  function depth() {
    var d = document.documentElement, h = d.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.round((window.scrollY / h) * 100) : 100;
    if (p > maxDepth) maxDepth = Math.min(p, 100);
  }
  window.addEventListener('scroll', depth, { passive: true });
  depth();
  var left = false;
  function leave() {
    if (left) return; left = true;
    send('leave', maxDepth + '%', Math.round((Date.now() - start) / 1000));
  }
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leave(); });
})();
