/* 푸꾸옥 3D 지도.
   three.js r128(전역 THREE)을 씁니다. 섬 모양·좌표·이동 시간은 알아보기 쉽게 단순화한 값이에요.
   3D가 안 뜨는 기기에서도 오른쪽 일정 목록과 장소 카드는 그대로 동작합니다. */
(function () {
  'use strict';
  var root = document.getElementById('map3d');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('m3stage'), canvas = $('m3canvas'), labelBox = $('m3labels');
  var elDays = $('m3days'), elTitle = $('m3title'), elSub = $('m3sub'), elStops = $('m3stops'), elCard = $('m3card');
  var elPlay = $('m3play'), elFallback = $('m3fallback'), elCompass = $('m3compass');
  var SHOTS = window.TRIP_SHOTS || {};
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var MAPQ = function (q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); };
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- 자료 ---------- */
  var KIND = {
    stay: { n: '숙소', c: 0xE0A030 },
    see: { n: '볼거리', c: 0x12A3AE },
    eat: { n: '맛집', c: 0xE2674C },
    beach: { n: '바다', c: 0x3D8FE0 },
    move: { n: '공항', c: 0x6B7C8C }
  };
  // lat, lon 은 대략의 위치. t 는 예상 이동 시간.
  var PL = {
    resort: { n: '프리미어 빌리지 (숙소)', s: '숙소 · 프리미어 빌리지', k: 'stay', lat: 10.011, lon: 104.044, ph: 'pq-resort-1', q: 'Premier Village Phu Quoc Resort',
      d: '섬 남쪽 끝 곶 전체가 리조트예요. 전용 수영장이 딸린 빌라에서 4박. 양쪽이 모두 바다입니다.', t: '' },
    airport: { n: '푸꾸옥 국제공항', s: '공항', k: 'move', lat: 10.170, lon: 103.993, ph: 'pq-airport', q: 'Phu Quoc International Airport',
      d: '인천에서 직항으로 약 6시간. 입국 뒤 리조트 차량이나 택시로 이동해요.', t: '숙소까지 차로 약 35분' },
    sunset: { n: '선셋타운 · 키스 브리지', s: '선셋타운', k: 'see', lat: 10.027, lon: 104.003, ph: 'pq-kiss-bridge', q: 'Sunset Town Phu Quoc',
      d: '지중해풍 거리와 바다 위 키스 브리지. 해 질 무렵이 가장 예쁘고, 밤에는 키스 오브 더 씨 쇼와 불꽃놀이가 있어요.', t: '숙소에서 차로 약 10분' },
    cable: { n: '혼똔 케이블카 타는 곳', s: '케이블카', k: 'see', lat: 10.029, lon: 104.012, ph: 'pq-cable-car', q: 'Hon Thom Cable Car An Thoi Station',
      d: '바다 위 7.9km를 건너 혼똔섬으로 가는 케이블카예요. 낮에 쉬는 시간이 있을 수 있으니 운행 시간을 미리 확인하세요.', t: '숙소에서 차로 약 10분' },
    honthom: { n: '혼똔섬', s: '혼똔섬', k: 'see', lat: 9.953, lon: 104.017, y: 1.15, q: 'Sun World Hon Thom Phu Quoc',
      d: '케이블카로 건너가는 섬. 워터파크와 해변이 있어 반나절 놀기 좋아요.', t: '케이블카로 약 15~20분' },
    khem: { n: '켐 비치', s: '켐 비치', k: 'beach', lat: 10.036, lon: 104.030, q: 'Bãi Khem Phú Quốc',
      d: '고운 백사장으로 유명한 해변. 스노클링 대신 가볍게 다녀오기 좋아요.', t: '숙소에서 차로 약 10분' },
    sao: { n: '사오 비치', s: '사오 비치', k: 'beach', lat: 10.057, lon: 104.036, ph: 'pq-sao-beach', q: 'Bãi Sao Phú Quốc',
      d: '하얀 모래와 옅은 물빛으로 유명한 해변. 해변 카페와 그네 사진 자리가 있어요.', t: '숙소에서 차로 약 15분' },
    snorkel: { n: '남쪽 섬 스노클링', s: '스노클링', k: 'beach', lat: 9.915, lon: 104.006, y: 0.05, q: 'An Thoi Archipelago snorkeling Phu Quoc',
      d: '안터이 항에서 배를 타고 남쪽 작은 섬들로 나가는 반나절 투어예요.', t: '안터이 항에서 배로 약 30분' },
    xinchao: { n: '씬짜오 해산물', s: '씬짜오', k: 'eat', lat: 10.204, lon: 103.9605, q: 'Xin Chào Seafood Restaurant Phú Quốc',
      d: '즈엉동 바닷가의 해산물 식당. 일몰 시간이 좋고, 공항이 가까워 마지막 날 저녁에 맞아요.', t: '공항까지 차로 약 15분' },
    eats: { n: '즈엉동 식당가', s: '즈엉동 식당가', k: 'eat', lat: 10.211, lon: 103.9615, q: 'Nhà Ghẹ Phú Quốc Crab House',
      d: '크랩 하우스(게·새우)와 MEO 키친(반쎄오·쌀국수)이 있는 거리예요.', t: '숙소에서 차로 약 50분' },
    market: { n: '즈엉동 야시장', s: '야시장', k: 'eat', lat: 10.2175, lon: 103.959, ph: 'pq-night-market', q: 'Chợ đêm Phú Quốc',
      d: '성게·가리비·오징어 구이와 땅콩, 철판 아이스크림.', t: '숙소에서 차로 약 50분' },
    dinhcau: { n: '딘꺼우 사원', s: '딘꺼우', k: 'see', lat: 10.2171, lon: 103.9556, ph: 'pq-dinh-cau', q: 'Dinh Cậu Phú Quốc',
      d: '즈엉동 바닷가 바위 위의 작은 사원. 야시장 바로 옆이라 일몰을 보고 걸어가면 돼요.', t: '야시장에서 걸어서 약 5분' },
    bunquay: { n: '분꿔이 끼엔써이', s: '분꿔이', k: 'eat', lat: 10.2195, lon: 103.9605, ph: 'pq-bun-quay', q: 'Bún Quậy Kiến Xây Phú Quốc',
      d: '푸꾸옥 명물 분꿔이. 즉석에서 빚은 어묵에 육수를 부어 먹는 쌀국수예요.', t: '야시장에서 걸어서 약 5분' },
    grandworld: { n: '그랜드월드', s: '그랜드월드', k: 'see', lat: 10.327, lon: 103.866, ph: 'pq-grand-world', q: 'Grand World Phú Quốc',
      d: '운하와 유럽풍 거리가 있는 북부의 큰 관광 단지. 빈원더스 바로 옆이에요.', t: '숙소에서 차로 약 1시간 20분' },
    vinwonders: { n: '빈원더스 · 빈펄 사파리', s: '빈원더스 · 사파리', k: 'see', lat: 10.339, lon: 103.859, ph: 'pq-vinwonders', q: 'VinWonders Phú Quốc',
      d: '테마파크(빈원더스)와 사파리 중 하나만 골라 오전을 보내요. 둘은 차로 10분 거리예요.', t: '숙소에서 차로 약 1시간 20분' }
  };
  var ORDER = ['resort', 'airport', 'sunset', 'cable', 'honthom', 'khem', 'sao', 'snorkel', 'grandworld', 'vinwonders', 'market', 'dinhcau', 'bunquay', 'eats', 'xinchao'];
  // stops: [시간, 장소, 설명]. from 은 그날 출발점(길을 그릴 때만 씀).
  var DAYS = [
    { d: '2/16', w: '화', h: '도착해서 빌라에서 쉬기', flight: 'in',
      sub: '새벽 비행기로 도착해 빌라에서 쉬는 날이에요.',
      stops: [['10:25', 'airport', '인천 06:25 출발, 푸꾸옥 도착'], ['11:30', 'resort', '짐 맡기고 점심. 15:00 체크인 뒤 전용 수영장'], ['저녁', 'sunset', '선셋타운 산책. 피곤하면 리조트 식당에서']] },
    { d: '2/17', w: '수', h: '혼똔섬 케이블카와 선셋타운', from: 'resort',
      sub: '숙소 근처에서만 움직이는 날. 차 타는 시간은 모두 10분 안팎이에요.',
      stops: [['오전', 'cable', '케이블카 타러 가기'], ['오전', 'honthom', '바다 위를 건너 혼똔섬. 워터파크와 해변'], ['오후', 'resort', '빌라에서 낮잠'], ['일몰', 'sunset', '키스 브리지에서 일몰, 밤에는 키스 오브 더 씨 쇼']] },
    { d: '2/18', w: '목', h: '북부 나들이',
      sub: '섬을 끝에서 끝까지 다녀오는 날. 북쪽을 먼저 보고 내려오면서 즈엉동에 들르면 되돌아가는 길이 없어요.',
      stops: [['08:30', 'resort', '출발. 북쪽 끝까지 차로 약 1시간 20분'], ['오전', 'vinwonders', '빈펄 사파리 또는 빈원더스 중 하나'], ['점심', 'grandworld', '점심 먹고 운하 산책'], ['16:00', 'bunquay', '즈엉동으로 내려와 분꿔이 한 그릇'], ['일몰', 'dinhcau', '바닷가 사원에서 일몰'], ['저녁', 'market', '야시장 해산물 구이. 숙소까지 약 50분']] },
    { d: '2/19', w: '금', h: '섬 호핑과 스파', from: 'resort',
      sub: '오전엔 배 타고 남쪽 섬, 오후엔 스파. 저녁만 즈엉동으로 나가요. 멀게 느껴지면 선셋타운의 수라로 바꿔도 됩니다.',
      stops: [['오전', 'snorkel', '남쪽 섬 스노클링 반나절. 가볍게 하려면 켐 비치'], ['오후', 'resort', '스파와 마사지'], ['저녁', 'eats', '크랩 하우스 또는 MEO 키친']] },
    { d: '2/20', w: '토', h: '마지막 날, 밤 비행기', flight: 'out',
      sub: '해변, 저녁 식당, 공항 순서로 북쪽으로 올라가서 밤 비행기 타기 편해요.',
      stops: [['오전', 'resort', '늦잠과 수영. 12:00 체크아웃'], ['오후', 'sao', '사오 비치와 해변 카페'], ['저녁', 'xinchao', '씬짜오에서 해산물'], ['23:30', 'airport', '공항 도착. 02:40 출발, 09:55 인천']] }
  ];

  var cur = { day: -1, place: null };
  var G = null; // 3D 쪽 조작 함수

  /* ---------- 오른쪽 목록과 카드 ---------- */
  function buildDayButtons() {
    var h = '<button type="button" data-day="-1" aria-pressed="true">섬 전체</button>';
    DAYS.forEach(function (d, i) { h += '<button type="button" data-day="' + i + '" aria-pressed="false">' + d.d + ' ' + d.w + '</button>'; });
    elDays.innerHTML = h;
  }
  function renderSide() {
    var h = '';
    if (cur.day < 0) {
      elTitle.textContent = '섬 전체';
      elSub.textContent = '숙소가 남쪽 끝이라 선셋타운, 케이블카, 해변이 모두 차로 15분 안이에요. 북쪽 나들이는 하루만 잡았어요.';
      ORDER.forEach(function (id) {
        var p = PL[id];
        h += '<li><button type="button" class="m3-stop" data-p="' + id + '"><span class="m3-dot k-' + p.k + '"></span><span class="m3-tm">' + KIND[p.k].n + '</span>'
          + '<span class="m3-tx"><b>' + esc(p.n) + '</b>' + (p.t ? '<small>' + esc(p.t) + '</small>' : '') + '</span></button></li>';
      });
    } else {
      var d = DAYS[cur.day];
      elTitle.textContent = d.d + ' ' + d.w + '요일 · ' + d.h;
      elSub.textContent = d.sub;
      d.stops.forEach(function (s, i) {
        var p = PL[s[1]];
        h += '<li><button type="button" class="m3-stop" data-p="' + s[1] + '" data-i="' + i + '"><span class="m3-nb">' + (i + 1) + '</span><span class="m3-tm">' + s[0] + '</span>'
          + '<span class="m3-tx"><b>' + esc(p.n) + '</b><small>' + esc(s[2]) + '</small></span></button></li>';
      });
    }
    elStops.innerHTML = h;
    markStops(null);
  }
  function markStops(btn) {
    var list = elStops.querySelectorAll('.m3-stop'), done = false;
    for (var i = 0; i < list.length; i++) {
      var on = btn ? list[i] === btn : (!done && list[i].dataset.p === cur.place);
      if (on) done = true;
      list[i].setAttribute('aria-current', on ? 'true' : 'false');
    }
  }
  function renderCard() {
    var id = cur.place;
    if (!id) { elCard.hidden = true; elCard.innerHTML = ''; return; }
    var p = PL[id], s = p.ph && SHOTS[p.ph], h = '';
    if (s) h += '<figure class="m3-ph"><img src="img/' + p.ph + '.jpg" alt="' + esc(s.cap) + '" width="' + s.w + '" height="' + s.h + '">'
      + '<figcaption>사진 <a href="' + s.src + '" target="_blank" rel="noopener">' + esc(s.by) + ' · ' + esc(s.lic) + '</a></figcaption></figure>';
    h += '<p class="m3-kind"><span class="m3-dot k-' + p.k + '"></span>' + KIND[p.k].n + '</p><h4>' + esc(p.n) + '</h4><p>' + esc(p.d) + '</p>';
    if (p.t) h += '<p class="m3-t">' + esc(p.t) + ' (예상)</p>';
    h += '<a class="btn" href="' + MAPQ(p.q) + '" target="_blank" rel="noopener">구글 지도에서 보기</a>';
    elCard.innerHTML = h;
    elCard.hidden = false;
    var im = elCard.querySelector('img');
    if (im) im.addEventListener('error', function () { var f = im.closest('figure'); if (f) f.remove(); });
  }

  var playTimer = null;
  function stopPlay() {
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    elPlay.setAttribute('aria-pressed', 'false');
    elPlay.textContent = '하루씩 자동으로 보기';
  }
  function startPlay() {
    if (playTimer) { stopPlay(); return; }
    elPlay.setAttribute('aria-pressed', 'true');
    elPlay.textContent = '멈추기';
    var i = 0;
    (function step() {
      selectDay(i, true);
      i++;
      playTimer = setTimeout(i < DAYS.length ? step : stopPlay, 6500);
    })();
  }
  function selectDay(i, auto) {
    if (!auto) stopPlay();
    cur.day = i; cur.place = null;
    var bs = elDays.querySelectorAll('button');
    for (var k = 0; k < bs.length; k++) bs[k].setAttribute('aria-pressed', String(Number(bs[k].dataset.day) === i));
    renderSide(); renderCard();
    if (G) G.setDay();
  }
  function selectPlace(id, fromMap, btn) {
    cur.place = id;
    markStops(btn || null);
    renderCard();
    if (G) G.setPlace(!fromMap);
    if (fromMap && elCard.scrollIntoView) elCard.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }

  buildDayButtons();
  renderSide();
  elDays.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) selectDay(Number(b.dataset.day)); });
  elStops.addEventListener('click', function (e) { var b = e.target.closest('.m3-stop'); if (b) { stopPlay(); selectPlace(b.dataset.p, false, b); } });
  elPlay.addEventListener('click', startPlay);

  /* ---------- 3D ---------- */
  function init3d() {
    var T = window.THREE;
    if (!T) throw new Error('three.js를 불러오지 못했어요');
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(34, 4 / 3, 1, 1600);
    var hemi = new T.HemisphereLight(0xffffff, 0x86a79d, 0.62);
    var sun = new T.DirectionalLight(0xfff0d2, 0.5);
    sun.position.set(-60, 90, 50);
    scene.add(hemi); scene.add(sun);
    scene.fog = new T.Fog(0xcfeaf0, 150, 440);

    function hex(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
    function ramp(st, v) {
      if (v <= st[0][0]) return hex(st[0][1]);
      for (var i = 1; i < st.length; i++) {
        if (v <= st[i][0]) {
          var a = hex(st[i - 1][1]), b = hex(st[i][1]), t = (v - st[i - 1][0]) / (st[i][0] - st[i - 1][0]);
          return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        }
      }
      return hex(st[st.length - 1][1]);
    }

    // 위도·경도를 km 좌표로. x 는 동쪽, y 는 북쪽. 화면 좌표는 (x, 높이, -y).
    var LAT0 = 10.2, LON0 = 103.965, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KY = 110.57;
    function xy(lat, lon) { return [(lon - LON0) * KX, (lat - LAT0) * KY]; }

    // 해안선(단순화). 북서쪽 간저우 곶에서 시계 방향.
    var COAST = [
      [10.377, 103.833], [10.386, 103.866], [10.372, 103.905], [10.378, 103.94], [10.402, 103.972], [10.428, 103.992],
      [10.448, 104.018], [10.44, 104.05], [10.41, 104.076], [10.37, 104.088], [10.32, 104.085], [10.27, 104.078],
      [10.23, 104.068], [10.18, 104.052], [10.14, 104.048], [10.105, 104.05], [10.08, 104.045], [10.063, 104.04],
      [10.05, 104.036], [10.035, 104.032], [10.022, 104.043], [10.008, 104.05], [10.003, 104.044], [10.012, 104.03],
      [10.005, 104.018], [10.003, 104.01], [10.012, 104.002], [10.027, 103.999], [10.05, 103.996], [10.08, 103.99],
      [10.11, 103.983], [10.14, 103.975], [10.17, 103.967], [10.2, 103.96], [10.217, 103.955], [10.24, 103.945],
      [10.265, 103.935], [10.295, 103.915], [10.315, 103.872], [10.33, 103.852], [10.35, 103.842]
    ];
    var C = new T.CatmullRomCurve3(COAST.map(function (p) { var q = xy(p[0], p[1]); return new T.Vector3(q[0], q[1], 0); }), true, 'centripetal')
      .getPoints(260).map(function (v) { return [v.x, v.y]; });
    C.pop();

    // 해안선까지의 거리(km). 섬 안쪽이면 +, 바다면 -.
    function distCoast(x, y) {
      var inside = false, dmin = 1e9, n = C.length;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var xi = C[i][0], yi = C[i][1], xj = C[j][0], yj = C[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
        var dx = xj - xi, dy = yj - yi, t = ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        var px = xi + t * dx - x, py = yi + t * dy - y, d = px * px + py * py;
        if (d < dmin) dmin = d;
      }
      return (inside ? 1 : -1) * Math.sqrt(dmin);
    }
    // 산. 실제보다 높이를 몇 배 과장했어요.
    var HILLS = [
      [10.37, 104.035, 3.2, 3.4, 4.0], [10.405, 104.0, 2.0, 4.0, 2.4], [10.30, 104.045, 2.4, 2.4, 5.0], [10.24, 104.04, 2.0, 2.1, 4.0],
      [10.17, 104.032, 1.4, 1.6, 3.4], [10.11, 104.03, 1.1, 1.4, 3.0], [10.36, 103.878, 1.5, 2.8, 2.0], [10.335, 103.925, 1.3, 3.0, 3.0],
      [10.28, 103.962, 1.0, 2.4, 3.0], [10.047, 104.018, 0.9, 1.1, 2.0], [10.078, 104.02, 0.8, 1.2, 1.9]
    ].map(function (h) { var q = xy(h[0], h[1]); return { x: q[0], y: q[1], a: h[2], sx: h[3], sy: h[4] }; });
    function hills(x, y) {
      var s = 0;
      for (var i = 0; i < HILLS.length; i++) { var H = HILLS[i], dx = (x - H.x) / H.sx, dy = (y - H.y) / H.sy; s += H.a * Math.exp(-(dx * dx + dy * dy)); }
      return s;
    }
    function noise(x, y) { return (Math.sin(x * 1.7 + y * 0.9) + Math.sin(x * 0.6 - y * 1.3 + 1.7) + Math.sin((x + y) * 2.3)) / 3; }
    var SAND_TOP = 0.2;
    function landH(x, y, d) {
      if (d === undefined) d = distCoast(x, y);
      if (d < 0.12) return -0.6;
      var t = Math.min(1, (d - 0.12) / 1.4); t = t * t * (3 - 2 * t);
      return 0.16 + 0.4 * t + t * (hills(x, y) + 0.22 * noise(x, y) + 0.1);
    }
    function groundY(x, y) { return Math.max(landH(x, y), SAND_TOP); }

    // 남쪽 작은 섬들(안터이 군도). [위도, 경도, 반지름 km, 높이, 가로 비율, 세로 비율]
    var ISLETS = [
      [9.951, 104.017, 1.25, 1.0, 0.75, 1.45], [9.988, 104.027, 0.55, 0.6, 1, 1], [9.973, 104.022, 0.5, 0.55, 1, 1.2],
      [9.925, 104.022, 0.6, 0.6, 1.2, 0.9], [9.918, 103.994, 0.5, 0.5, 1, 1], [9.902, 104.02, 0.65, 0.6, 1, 1.2],
      [9.893, 104.002, 0.5, 0.5, 1.1, 1], [10.455, 104.062, 0.5, 0.5, 1, 1]
    ].map(function (s) { var q = xy(s[0], s[1]); return { x: q[0], y: q[1], r: s[2], h: s[3], sx: s[4], sy: s[5] }; });

    /* 바다: 해안에서 멀수록 짙어지는 색 */
    (function () {
      var g = new T.PlaneGeometry(88, 104, 100, 118);
      g.translate(0, -4, 0);
      var pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      var st = [[0, 0x8fe6da], [0.9, 0x58cfd3], [2.4, 0x2fb0c6], [5.5, 0x1b93b8], [11, 0x147fab]];
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i), o = Math.max(0, -distCoast(x, y));
        for (var k = 0; k < ISLETS.length; k++) { var s = ISLETS[k]; o = Math.min(o, Math.max(0, Math.sqrt((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y)) - s.r)); }
        var c = ramp(st, o + 0.25 * noise(x * 0.7, y * 0.7)), j = i * 3;
        col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2];
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.rotateX(-Math.PI / 2);
      scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
      var far = new T.Mesh(new T.PlaneGeometry(2400, 2400), new T.MeshLambertMaterial({ color: 0x147fab }));
      far.rotation.x = -Math.PI / 2; far.position.y = -0.06;
      scene.add(far);
    })();

    /* 모래 띠: 해안선 그대로 */
    (function () {
      var sh = new T.Shape();
      C.forEach(function (p, i) { if (i) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); });
      sh.closePath();
      var g = new T.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, SAND_TOP - 0.8, 0);
      scene.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf1e3ba, roughness: 1, metalness: 0 })));
    })();

    /* 땅: 격자에 높이와 색을 입힘 */
    (function () {
      var x0 = -16.5, x1 = 15.5, y0 = -23.5, y1 = 29.5;
      var g = new T.PlaneGeometry(x1 - x0, y1 - y0, 80, 132);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
      var pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      var st = [[0.2, 0xdcd59f], [0.5, 0x9fce80], [1.1, 0x67b56c], [2.3, 0x44975b], [3.6, 0x2f7a4c]];
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i), h = landH(x, y);
        pos.setZ(i, h);
        var c = ramp(st, h), j = i * 3;
        col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2];
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.rotateX(-Math.PI / 2);
      g.computeVertexNormals();
      scene.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 })));
    })();

    /* 작은 섬 */
    (function () {
      var sand = new T.MeshStandardMaterial({ color: 0xf1e3ba, roughness: 1 }), green = new T.MeshStandardMaterial({ color: 0x55a865, roughness: 1, flatShading: true });
      ISLETS.forEach(function (s) {
        var b = new T.Mesh(new T.CylinderGeometry(s.r * 1.12, s.r * 1.25, 0.2, 14), sand);
        b.position.set(s.x, 0.08, -s.y); b.scale.set(s.sx, 1, s.sy); scene.add(b);
        var m = new T.Mesh(new T.IcosahedronGeometry(s.r, 1), green);
        m.position.set(s.x, 0.15, -s.y); m.scale.set(s.sx, s.h / s.r, s.sy); scene.add(m);
      });
    })();

    /* 큰길 */
    function roadTube(pts) {
      var v = pts.map(function (p) { var q = xy(p[0], p[1]); return new T.Vector3(q[0], groundY(q[0], q[1]) + 0.1, -q[1]); });
      var g = new T.TubeGeometry(new T.CatmullRomCurve3(v), v.length * 10, 0.07, 5, false);
      scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xfbf4e2, transparent: true, opacity: 0.8 })));
    }
    roadTube([[10.018, 104.012], [10.04, 104.016], [10.062, 104.026], [10.09, 104.03], [10.12, 104.026], [10.15, 104.012], [10.175, 104.002], [10.2, 103.975],
      [10.218, 103.963], [10.25, 103.953], [10.285, 103.94], [10.31, 103.905], [10.326, 103.874], [10.345, 103.856], [10.366, 103.846]]);
    roadTube([[10.04, 104.016], [10.028, 104.03], [10.017, 104.04], [10.011, 104.044]]);

    /* 케이블카 */
    var cabins = [], cableCurve;
    (function () {
      var raw = [[10.029, 104.012, 1.5], [10.012, 104.017, 2.6], [9.988, 104.027, 2.9], [9.973, 104.022, 2.8], [9.958, 104.018, 1.5]];
      var pts = raw.map(function (p) { var q = xy(p[0], p[1]); return new T.Vector3(q[0], p[2], -q[1]); });
      cableCurve = new T.CatmullRomCurve3(pts);
      var lg = new T.BufferGeometry().setFromPoints(cableCurve.getPoints(60));
      scene.add(new T.Line(lg, new T.LineBasicMaterial({ color: 0x29454d })));
      var pm = new T.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.8 });
      for (var i = 1; i < 4; i++) {
        var m = new T.Mesh(new T.BoxGeometry(0.14, pts[i].y, 0.14), pm);
        m.position.set(pts[i].x, pts[i].y / 2, pts[i].z); scene.add(m);
      }
      var cm = new T.MeshStandardMaterial({ color: 0xe2473b, roughness: 0.5 });
      for (var k = 0; k < 4; k++) { var c = new T.Mesh(new T.BoxGeometry(0.26, 0.26, 0.26), cm); scene.add(c); cabins.push(c); }
    })();

    /* 핀 */
    var pins = {}, hits = [];
    function house(mat, wall) {
      var g = new T.Group();
      var b = new T.Mesh(new T.BoxGeometry(0.95, 0.55, 0.8), wall); b.position.y = -0.1;
      var r = new T.Mesh(new T.ConeGeometry(0.82, 0.52, 4), mat); r.rotation.y = Math.PI / 4; r.position.y = 0.43;
      g.add(b); g.add(r);
      return g;
    }
    Object.keys(PL).forEach(function (id) {
      var p = PL[id], q = xy(p.lat, p.lon);
      p.x = q[0]; p.yk = q[1]; p.g = (p.y != null) ? p.y : groundY(q[0], q[1]);
      var g = new T.Group();
      g.position.set(p.x, p.g, -p.yk);
      var mat = new T.MeshStandardMaterial({ color: KIND[p.k].c, roughness: 0.45, metalness: 0, transparent: true });
      var white = new T.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.8, transparent: true });
      var stem = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.5, 6), white); stem.position.y = 0.75;
      var head = p.k === 'stay' ? house(mat, white) : new T.Mesh(new T.SphereGeometry(0.52, 18, 14), mat);
      head.position.y = 2.0;
      var hit = new T.Mesh(new T.SphereGeometry(1.0, 8, 6), new T.MeshBasicMaterial({ visible: false }));
      hit.position.y = 1.8; hit.userData.id = id;
      g.add(stem); g.add(head); g.add(hit);
      scene.add(g);
      hits.push(hit);
      pins[id] = { g: g, mats: [mat, white], k: 1 };
    });
    var ring = new T.Mesh(new T.RingGeometry(0.8, 1.08, 40), new T.MeshBasicMaterial({ color: 0xffc24a, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);

    /* 이름표 */
    var labels = {};
    Object.keys(PL).forEach(function (id) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'm3-l k-' + PL[id].k; b.dataset.p = id; b.tabIndex = -1;
      labelBox.appendChild(b);
      labels[id] = { el: b, w: 0, h: 0, active: true, on: false };
    });
    labelBox.addEventListener('click', function (e) { var b = e.target.closest('.m3-l'); if (b) { stopPlay(); selectPlace(b.dataset.p, true); } });
    var prio = ORDER.slice();
    function refreshLabels() {
      var d = cur.day >= 0 ? DAYS[cur.day] : null, seq = [];
      Object.keys(labels).forEach(function (id) {
        var nums = [];
        if (d) d.stops.forEach(function (s, i) { if (s[1] === id) nums.push(i + 1); });
        var L = labels[id];
        L.el.innerHTML = '<i></i>' + (nums.length ? '<span class="nb">' + nums.join('·') + '</span>' : '') + esc(PL[id].s);
        L.active = !d || nums.length > 0;
        L.w = 0;
        var pin = pins[id];
        pin.k = L.active ? 1 : 0.62;
        pin.mats.forEach(function (m) { m.opacity = L.active ? 1 : 0.38; });
      });
      if (d) d.stops.forEach(function (s) { if (seq.indexOf(s[1]) < 0) seq.push(s[1]); });
      prio = seq.concat(ORDER.filter(function (id) { return seq.indexOf(id) < 0; }));
    }

    /* 그날 다니는 길 */
    var routeGroup = new T.Group(); scene.add(routeGroup);
    var routeMat = new T.MeshBasicMaterial({ color: 0xffb53d });
    var SEG = 44, RAD = 6, legs = [], routeT = 0;
    var mover = new T.Mesh(new T.SphereGeometry(0.34, 14, 10), new T.MeshBasicMaterial({ color: 0xffffff }));
    mover.visible = false; scene.add(mover);
    function buildRoute() {
      while (routeGroup.children.length) { var c = routeGroup.children.pop(); c.geometry.dispose(); }
      legs = []; routeT = 0; mover.visible = false;
      if (cur.day < 0) return;
      var d = DAYS[cur.day], seq = (d.from ? [d.from] : []).concat(d.stops.map(function (s) { return s[1]; }));
      for (var i = 1; i < seq.length; i++) {
        var a = PL[seq[i - 1]], b = PL[seq[i]];
        if (a === b) continue;
        var A = new T.Vector3(a.x, a.g + 0.25, -a.yk), B = new T.Vector3(b.x, b.g + 0.25, -b.yk), dist = A.distanceTo(B);
        var M = A.clone().add(B).multiplyScalar(0.5);
        M.y = Math.max(A.y, B.y) + Math.min(9, 1.2 + dist * 0.26);
        var curve = new T.QuadraticBezierCurve3(A, M, B);
        var geo = new T.TubeGeometry(curve, SEG, 0.16, RAD, false);
        if (!reduce) geo.setDrawRange(0, 0);
        routeGroup.add(new T.Mesh(geo, routeMat));
        legs.push({ curve: curve, geo: geo });
      }
    }

    /* 비행기 */
    var plane = new T.Group(), flightCurve = null, flightLine = null, flightT = 0;
    (function () {
      var body = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), tail = new T.MeshStandardMaterial({ color: 0xe5482f, roughness: 0.5 });
      var f = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 2.6, 10), body); f.rotation.x = Math.PI / 2;
      var n = new T.Mesh(new T.ConeGeometry(0.28, 0.6, 10), body); n.rotation.x = Math.PI / 2; n.position.z = 1.6;
      var w = new T.Mesh(new T.BoxGeometry(3.6, 0.06, 0.72), body); w.position.z = 0.1;
      var tf = new T.Mesh(new T.BoxGeometry(0.07, 0.75, 0.55), tail); tf.position.set(0, 0.45, -1.1);
      var tp = new T.Mesh(new T.BoxGeometry(1.4, 0.05, 0.42), tail); tp.position.set(0, 0.08, -1.12);
      plane.add(f); plane.add(n); plane.add(w); plane.add(tf); plane.add(tp);
      plane.visible = false; scene.add(plane);
    })();
    function buildFlight() {
      if (flightLine) { scene.remove(flightLine); flightLine.geometry.dispose(); flightLine = null; }
      flightCurve = null; plane.visible = false; flightT = 0;
      var d = cur.day >= 0 ? DAYS[cur.day] : null;
      if (!d || !d.flight) return;
      var a = PL.airport;
      // 인천은 북동쪽이라 그쪽 하늘에서 내려오고 그쪽으로 떠나요.
      var pts = [new T.Vector3(a.x + 54, 31, -(a.yk + 90)), new T.Vector3(a.x + 22, 11, -(a.yk + 36)), new T.Vector3(a.x + 5, 2.8, -(a.yk + 8)), new T.Vector3(a.x, a.g + 0.6, -a.yk)];
      if (d.flight === 'out') pts.reverse();
      flightCurve = new T.CatmullRomCurve3(pts);
      var lg = new T.BufferGeometry().setFromPoints(flightCurve.getPoints(80));
      flightLine = new T.Line(lg, new T.LineDashedMaterial({ color: 0xffffff, dashSize: 1.3, gapSize: 1.0, transparent: true, opacity: 0.85 }));
      flightLine.computeLineDistances();
      scene.add(flightLine);
      plane.visible = true;
    }

    /* 카메라 */
    var HOME = { tx: 0.6, tz: 3.5, r: 77, th: -0.42, ph: 0.95 };
    var cam = { tx: HOME.tx, tz: HOME.tz, r: HOME.r, th: HOME.th, ph: HOME.ph }, fly = null, idle = !reduce;
    var RMIN = 12, RMAX = 150;
    function placeCamera() {
      var sp = Math.sin(cam.ph), cp = Math.cos(cam.ph);
      camera.position.set(cam.tx + cam.r * sp * Math.sin(cam.th), cam.r * cp, cam.tz + cam.r * sp * Math.cos(cam.th));
      camera.lookAt(cam.tx, 0, cam.tz);
    }
    function flyTo(to, ms) {
      if (reduce || !ms) { for (var k in to) cam[k] = to[k]; fly = null; return; }
      var from = {};
      for (var k2 in to) from[k2] = cam[k2];
      if (to.th != null) { // 가까운 쪽으로 돌기
        var dth = to.th - from.th, PI2 = Math.PI * 2;
        dth = ((dth + Math.PI) % PI2 + PI2) % PI2 - Math.PI;
        to.th = from.th + dth;
      }
      fly = { from: from, to: to, t0: performance.now(), ms: ms };
    }
    function dayView() {
      if (cur.day < 0) return { tx: HOME.tx, tz: HOME.tz, r: HOME.r, ph: HOME.ph };
      var d = DAYS[cur.day], ids = (d.from ? [d.from] : []).concat(d.stops.map(function (s) { return s[1]; }));
      var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      ids.forEach(function (id) { var p = PL[id]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, -p.yk); z1 = Math.max(z1, -p.yk); });
      var span = Math.max(x1 - x0, z1 - z0);
      return { tx: (x0 + x1) / 2, tz: (z0 + z1) / 2, r: clamp(span * 1.8 + 20, 24, 100), ph: 0.9 };
    }

    /* 조작 */
    var ptrs = {}, nPtr = 0, down = null, pinch = 0;
    function pdist() { var k = Object.keys(ptrs); if (k.length < 2) return 0; var a = ptrs[k[0]], b = ptrs[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    function pan(dx, dy) {
      var s = cam.r * 0.0016, c = Math.cos(cam.th), n = Math.sin(cam.th);
      cam.tx = clamp(cam.tx - dx * s * c - dy * s * n, -30, 30);
      cam.tz = clamp(cam.tz + dx * s * n - dy * s * c, -45, 45);
    }
    function touch() { idle = false; fly = null; }
    var ray = new T.Raycaster(), nd = new T.Vector2();
    function pick(cx, cy) {
      var r = canvas.getBoundingClientRect();
      nd.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(nd, camera);
      var h = ray.intersectObjects(hits, false);
      return h.length ? h[0].object.userData.id : null;
    }
    canvas.addEventListener('pointerdown', function (e) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      nPtr = Object.keys(ptrs).length;
      if (nPtr === 1) down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false, pan: e.button === 2 || e.shiftKey };
      else { down = null; pinch = pdist(); }
      touch();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = ptrs[e.pointerId];
      if (!p) { if (e.pointerType === 'mouse') canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : ''; return; }
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (nPtr === 1 && down) {
        if (Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6) down.moved = true;
        if (!down.moved) return;
        if (down.pan) pan(dx, dy);
        else { cam.th -= dx * 0.006; cam.ph = clamp(cam.ph - dy * 0.005, 0.12, 1.36); }
      } else if (nPtr === 2) {
        var d = pdist();
        if (pinch > 0 && d > 0) cam.r = clamp(cam.r * pinch / d, RMIN, RMAX);
        pinch = d;
        pan(dx * 0.5, dy * 0.5);
      }
    });
    function up(e) {
      var was = down;
      delete ptrs[e.pointerId];
      nPtr = Object.keys(ptrs).length;
      if (nPtr === 0) {
        down = null;
        if (e.type === 'pointerup' && was && !was.moved && Date.now() - was.t < 600) {
          var id = pick(e.clientX, e.clientY);
          if (id) { stopPlay(); selectPlace(id, true); }
        }
      } else if (nPtr === 1) {
        var k = Object.keys(ptrs)[0];
        down = { x: ptrs[k].x, y: ptrs[k].y, t: 0, moved: true, pan: false };
      }
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return; // 그냥 휠은 페이지를 내리는 데 쓰게 둠
      e.preventDefault();
      cam.r = clamp(cam.r * Math.exp(e.deltaY * 0.0025), RMIN, RMAX);
      touch();
    }, { passive: false });
    canvas.addEventListener('keydown', function (e) {
      var k = e.key, used = true;
      if (k === 'ArrowLeft') cam.th += 0.12;
      else if (k === 'ArrowRight') cam.th -= 0.12;
      else if (k === 'ArrowUp') cam.ph = clamp(cam.ph - 0.08, 0.12, 1.36);
      else if (k === 'ArrowDown') cam.ph = clamp(cam.ph + 0.08, 0.12, 1.36);
      else if (k === '+' || k === '=') cam.r = clamp(cam.r * 0.85, RMIN, RMAX);
      else if (k === '-') cam.r = clamp(cam.r / 0.85, RMIN, RMAX);
      else used = false;
      if (used) { e.preventDefault(); touch(); }
    });
    $('m3zin').addEventListener('click', function () { idle = false; flyTo({ r: clamp(cam.r * 0.7, RMIN, RMAX) }, 300); });
    $('m3zout').addEventListener('click', function () { idle = false; flyTo({ r: clamp(cam.r / 0.7, RMIN, RMAX) }, 300); });
    $('m3home').addEventListener('click', function () { idle = false; var v = dayView(); v.th = HOME.th; flyTo(v, 800); });

    /* 테마와 크기 */
    function applyTheme() {
      var cs = getComputedStyle(stage), low = cs.getPropertyValue('--sky-low').trim() || '#cfeaf0';
      scene.fog.color.set(low);
      var dark = cs.getPropertyValue('--sky-night').trim() === '1';
      hemi.intensity = dark ? 0.42 : 0.62;
      sun.intensity = dark ? 0.3 : 0.5;
    }
    var SW = 0, SH = 0;
    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      SW = w; SH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      Object.keys(labels).forEach(function (id) { labels[id].w = 0; });
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', applyTheme); else if (mq.addListener) mq.addListener(applyTheme);
    }
    if (window.MutationObserver) new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    /* 이름표 자리 잡기 */
    var v3 = new T.Vector3(), placed = [];
    function hideLabel(L) { if (L.on) { L.el.style.visibility = 'hidden'; L.on = false; } }
    function layoutLabels(s) {
      placed.length = 0;
      var order = cur.place ? [cur.place].concat(prio.filter(function (id) { return id !== cur.place; })) : prio;
      for (var n = 0; n < order.length; n++) {
        var id = order[n], L = labels[id], p = PL[id], sel = id === cur.place;
        if (!L.active && !sel) { hideLabel(L); continue; }
        v3.set(p.x, p.g + 2.75 * s * pins[id].k, -p.yk).project(camera);
        if (v3.z > 1 || v3.z < -1) { hideLabel(L); continue; }
        if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
        var sx = (v3.x * 0.5 + 0.5) * SW, sy = (-v3.y * 0.5 + 0.5) * SH;
        if (sx < -20 || sx > SW + 20 || sy < 0 || sy > SH + 30) { hideLabel(L); continue; }
        // 자리 후보: 핀 위, 오른쪽, 왼쪽, 오른쪽 위, 왼쪽 위. 앞에서 쓰던 자리를 먼저 봐서 덜 깜빡이게 함.
        var cand = [[sx - L.w / 2, sy - L.h - 3], [sx + 13, sy + 3], [sx - L.w - 13, sy + 3], [sx + 9, sy - L.h - 3], [sx - L.w - 9, sy - L.h - 3]];
        var tryOrder = [L.slot || 0, 0, 1, 2, 3, 4], x0 = 0, y0 = 0, x1 = 0, y1 = 0, ok = false;
        for (var t = 0; t < tryOrder.length && !ok; t++) {
          var cd = cand[tryOrder[t]];
          x0 = clamp(cd[0], 4, Math.max(4, SW - L.w - 4)); y0 = cd[1]; x1 = x0 + L.w; y1 = y0 + L.h;
          if (y0 < 2 || y1 > SH - 2) continue;
          ok = true;
          for (var m = 0; m < placed.length; m++) { var q = placed[m]; if (x0 < q[2] + 3 && x1 > q[0] - 3 && y0 < q[3] + 2 && y1 > q[1] - 2) { ok = false; break; } }
          if (ok) L.slot = tryOrder[t];
          else if (sel && t === tryOrder.length - 1) { ok = true; }
        }
        if (!ok) { hideLabel(L); continue; }
        L.el.style.transform = 'translate(' + Math.round(x0) + 'px,' + Math.round(y0) + 'px)';
        if (!L.on) { L.el.style.visibility = 'visible'; L.on = true; }
        L.el.classList.toggle('sel', sel);
        placed.push([x0, y0, x1, y1]);
      }
    }

    /* 그리기 */
    var last = 0, clock = 0, queued = false, visible = true;
    function frame(ts) {
      queued = false;
      if (!visible || document.hidden) return;
      var dt = Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts; clock += dt;
      if (fly) {
        var u = clamp((performance.now() - fly.t0) / fly.ms, 0, 1), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        for (var k in fly.to) cam[k] = fly.from[k] + (fly.to[k] - fly.from[k]) * e;
        if (u >= 1) fly = null;
      } else if (idle) cam.th += dt * 0.025;
      placeCamera();
      var s = clamp(cam.r / 55, 0.35, 1.8);
      for (var id in pins) pins[id].g.scale.setScalar(s * pins[id].k);
      if (cur.place) {
        var p = PL[cur.place], pulse = reduce ? 1.15 : 1 + 0.35 * (0.5 + 0.5 * Math.sin(clock * 3.2));
        ring.visible = true; ring.position.set(p.x, p.g + 0.08, -p.yk); ring.scale.setScalar(s * pulse);
        ring.material.opacity = reduce ? 0.9 : 1.15 - 0.5 * (pulse - 1) / 0.35;
      } else ring.visible = false;
      if (legs.length) {
        if (!reduce) {
          routeT += dt * 1.5;
          for (var i = 0; i < legs.length; i++) legs[i].geo.setDrawRange(0, Math.floor(clamp(routeT - i, 0, 1) * SEG) * RAD * 6);
          var m = routeT - legs.length - 0.3;
          if (m > 0) {
            m = (m * 0.55) % (legs.length + 0.5);
            var li = Math.floor(m);
            if (li < legs.length) { mover.visible = true; mover.position.copy(legs[li].curve.getPoint(m - li)); mover.scale.setScalar(s); }
            else mover.visible = false;
          }
        }
      }
      if (!reduce) for (var c = 0; c < cabins.length; c++) cabins[c].position.copy(cableCurve.getPoint((clock * 0.035 + c / cabins.length) % 1));
      else for (var c2 = 0; c2 < cabins.length; c2++) cabins[c2].position.copy(cableCurve.getPoint((c2 + 0.5) / cabins.length));
      if (flightCurve) {
        var out = DAYS[cur.day].flight === 'out', ft;
        if (reduce) ft = out ? 0.02 : 0.98;
        else { flightT = (flightT + dt) % 9.5; ft = out ? clamp((flightT - 1.5) / 6, 0, 1) : clamp(flightT / 6, 0, 1); ft = ft * ft * (3 - 2 * ft); }
        var pp = flightCurve.getPoint(Math.min(ft, 0.999)), pn = flightCurve.getPoint(Math.min(ft + 0.01, 1));
        plane.position.copy(pp); plane.lookAt(pn); plane.scale.setScalar(clamp(s, 0.7, 1.6));
      }
      renderer.render(scene, camera);
      layoutLabels(s);
      if (elCompass) elCompass.style.transform = 'rotate(' + cam.th.toFixed(3) + 'rad)';
      request();
    }
    function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) request(); }, { rootMargin: '100px' }).observe(stage);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) request(); });

    G = {
      setDay: function () {
        refreshLabels(); buildRoute(); buildFlight();
        idle = false;
        flyTo(dayView(), 1200);
        request();
      },
      setPlace: function (move) {
        idle = false;
        if (move && cur.place) { var p = PL[cur.place]; flyTo({ tx: p.x, tz: -p.yk, r: Math.min(cam.r, 34) }, 900); }
        request();
      }
    };

    applyTheme(); resize(); refreshLabels(); placeCamera(); request();
  }

  try { init3d(); }
  catch (err) {
    if (elFallback) elFallback.hidden = false;
    stage.classList.add('m3-off');
    if (window.console) console.warn('3D 지도를 띄우지 못했어요:', err);
  }
})();
