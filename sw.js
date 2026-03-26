const CACHE_NAME = 'entrenamiento-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap',
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,300,0,0'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.map(k => {
        if (k !== CACHE_NAME) return caches.delete(k);
      })
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});

// --- TIMER & NOTIFICATIONS ---
let timerInterval = null;
let endTime = 0;
let label = '';

self.addEventListener('message', (e) => {
  const data = e.data;
  if (!data) return;

  if (data.type === 'START_TIMER') {
    clearInterval(timerInterval);
    if (data.endTime) {
      endTime = data.endTime;
    } else if (data.duration) {
      endTime = Date.now() + data.duration * 1000;
    }
    label = data.label || 'Temporizador';
    let currentDuration = Math.max(0, Math.round((endTime - Date.now()) / 1000));
    
    // Show persistent notification
    showNotification(currentDuration);

    timerInterval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.round((endTime - now) / 1000));
      
      // Notify clients
      self.clients.matchAll().then(clients => {
        clients.forEach(client => client.postMessage({ type: 'TIMER_TICK', remaining }));
      });

      // Update notification
      showNotification(remaining);

      if (remaining === 0) {
        clearInterval(timerInterval);
      }
    }, 1000);
  } else if (data.type === 'STOP_TIMER') {
    clearInterval(timerInterval);
    self.registration.getNotifications({ tag: 'timer' }).then(notifs => {
      notifs.forEach(n => n.close());
    });
  }
});

function formatTime(s) {
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return m > 0 ? `${m}:${ss.toString().padStart(2, '0')}` : String(s);
}

function showNotification(remaining) {
  if (remaining <= 0) {
    self.registration.showNotification('¡Tiempo cumplido!', {
      body: label,
      icon: './icon-192.png',
      tag: 'timer',
      vibrate: [300, 100, 300, 100, 500],
      requireInteraction: true
    });
  } else {
    self.registration.showNotification(label, {
      body: `⏳ ${formatTime(remaining)} restante`,
      icon: './icon-192.png',
      tag: 'timer',
      silent: true,
      requireInteraction: true
    });
  }
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      if (clientList.length > 0) {
        let client = clientList[0];
        for (let i = 0; i < clientList.length; i++) {
          if (clientList[i].focused) { client = clientList[i]; }
        }
        return client.focus();
      }
      return self.clients.openWindow('./index.html');
    })
  );
});
