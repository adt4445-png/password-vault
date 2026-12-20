/* 내 금고 service worker — 오프라인 앱 셸만 캐시한다.
   모든 계정 데이터는 이 기기의 localStorage에만 암호화되어 저장되며 어디로도 전송되지 않는다. */
const CACHE = "naegeumgo-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./vault-room.jpg",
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

  // 페이지: 네트워크 우선(새 배포 반영), 오프라인일 때 캐시로 대체
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 그 외 정적 자산: 캐시 우선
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
