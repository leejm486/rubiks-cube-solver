const CACHE_NAME = 'cube-solver-v1';
const ASSETS = [
    './',
    './index.html',
    './style.css',
    './camera.js',
    './cube3d.js',
    './solver.js',
    './icon.svg',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/cubejs/lib/cube.min.js',
    'https://cdn.jsdelivr.net/npm/cubejs/lib/solve.js',
    'https://esm.sh/rubiks-cube-solver@latest'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        fetch(e.request).catch(() => caches.match(e.request))
    );
});
