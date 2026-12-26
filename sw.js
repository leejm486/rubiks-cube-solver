const CACHE_NAME = 'cube-solver-v13';
const ASSETS = [
    './',
    './index.html',
    './style.css?v=13',
    './camera.js?v=13',
    './cube3d.js?v=13',
    './solver.js?v=13',
    './manifest.json',
    './icon.svg',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/cubejs@1.3.2/lib/cube.min.js',
    'https://cdn.jsdelivr.net/npm/cubejs@1.3.2/lib/solve.js',
    'https://esm.sh/rubiks-cube-solver@1.2.0/es2022/rubiks-cube-solver.bundle.mjs'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.filter((key) => key.startsWith('cube-solver-') && key !== CACHE_NAME).map((key) => caches.delete(key))
        ))
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        fetch(e.request).catch(() => caches.match(e.request))
    );
});
