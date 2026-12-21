/* 내 금고 service worker — 오프라인 앱 셸만 캐시한다.
   모든 계정 데이터는 이 기기의 localStorage에만 암호화되어 저장되며 어디로도 전송되지 않는다. */
const CACHE = "naegeumgo-v9";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./vault-logo.png",
  "./vault-open.mp4"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // HTTP 캐시를 건너뛰고 새 배포 파일을 바로 받아 새 버전이 즉시 적용되게 한다
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);
  const isPage = req.mode === "navigate"
    || url.pathname.endsWith("/")
    || url.pathname.endsWith("/index.html");

  // 페이지(index.html): 네트워크 우선 + no-store.
  // 온라인이면 HTTP 캐시를 건너뛰고 항상 최신 파일을 바로 받아 캐시를 갱신한 뒤 반환하고,
  // 오프라인·실패 시에만 캐시로 대체한다.
  if (isPage) {
    event.respondWith(
      fetch(req.url, { cache: "no-store", credentials: "same-origin" })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 그 외 정적 자산(이미지·영상·아이콘 등): 캐시 우선
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
