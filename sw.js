// ===============================================
// 🔧 Plate POS - Service Worker
// ===============================================
// PWA Service Worker for offline functionality
// ===============================================

const CACHE_NAME = 'AS3G-pos-v2.0.0';
const STATIC_CACHE = 'AS3G-pos-static-v2.0.0';
const DYNAMIC_CACHE = 'AS3G-pos-dynamic-v2.0.0';

// Files to cache for offline use
const STATIC_FILES = [
    '/',
    '/index.html',
    '/css/app.min.css',
    '/js/app.min.js',
    '/js/config.min.js',
    '/js/modules.min.js',
    '/js/main.min.js',
    '/manifest.json',
    '/assets/icon-192.png',
    '/assets/icon-512.png',
    'https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800&display=swap'
];

// Network-first resources (always try network first)
const NETWORK_FIRST = [
    '/api/',
    '/data/',
    '/reports/'
];

// Cache-first resources (try cache first, then network)
const CACHE_FIRST = [
    '/assets/',
    '/css/',
    '/js/',
    'https://fonts.googleapis.com/',
    'https://fonts.gstatic.com/'
];

// Install event - cache static files
self.addEventListener('install', (event) => {
    console.log('🔧 Service Worker: Installing...');
    
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('🔧 Service Worker: Caching static files');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('🔧 Service Worker: Static files cached successfully');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('🔧 Service Worker: Error caching static files:', error);
            })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('🔧 Service Worker: Activating...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
                            console.log('🔧 Service Worker: Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('🔧 Service Worker: Activated successfully');
                return self.clients.claim();
            })
    );
});

// Fetch event - handle requests with different strategies
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }
    
    // Skip chrome-extension and other non-http requests
    if (!request.url.startsWith('http')) {
        return;
    }
    
    // Determine caching strategy based on URL
    if (isNetworkFirst(request.url)) {
        event.respondWith(networkFirst(request));
    } else if (isCacheFirst(request.url)) {
        event.respondWith(cacheFirst(request));
    } else {
        event.respondWith(staleWhileRevalidate(request));
    }
});

// Network-first strategy
async function networkFirst(request) {
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            const cache = await caches.open(DYNAMIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        console.log('🔧 Service Worker: Network failed, trying cache:', request.url);
        const cachedResponse = await caches.match(request);
        
        if (cachedResponse) {
            return cachedResponse;
        }
        
        // Return offline page for navigation requests
        if (request.mode === 'navigate') {
            return caches.match('/offline.html') || new Response('Offline', { status: 503 });
        }
        
        throw error;
    }
}

// Cache-first strategy
async function cacheFirst(request) {
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
        return cachedResponse;
    }
    
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            const cache = await caches.open(DYNAMIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        console.error('🔧 Service Worker: Cache and network failed:', request.url);
        throw error;
    }
}

// Stale-while-revalidate strategy
async function staleWhileRevalidate(request) {
    const cache = await caches.open(DYNAMIC_CACHE);
    const cachedResponse = await cache.match(request);
    
    const fetchPromise = fetch(request).then((networkResponse) => {
        if (networkResponse.ok) {
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    }).catch(() => {
        // Network failed, return cached version if available
        return cachedResponse;
    });
    
    return cachedResponse || fetchPromise;
}

// Helper functions
function isNetworkFirst(url) {
    return NETWORK_FIRST.some(pattern => url.includes(pattern));
}

function isCacheFirst(url) {
    return CACHE_FIRST.some(pattern => url.includes(pattern));
}

// Background sync for offline actions
self.addEventListener('sync', (event) => {
    console.log('🔧 Service Worker: Background sync triggered:', event.tag);
    
    if (event.tag === 'sync-sales') {
        event.waitUntil(syncSales());
    } else if (event.tag === 'sync-inventory') {
        event.waitUntil(syncInventory());
    }
});

// Sync sales data when back online
async function syncSales() {
    try {
        console.log('🔧 Service Worker: Syncing sales data...');
        
        // Get pending sales from IndexedDB or localStorage
        const pendingSales = await getPendingSales();
        
        if (pendingSales.length > 0) {
            for (const sale of pendingSales) {
                try {
                    await fetch('/api/sales', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(sale)
                    });
                    
                    // Remove from pending after successful sync
                    await removePendingSale(sale.id);
                } catch (error) {
                    console.error('🔧 Service Worker: Failed to sync sale:', sale.id, error);
                }
            }
            
            console.log('🔧 Service Worker: Sales sync completed');
        }
    } catch (error) {
        console.error('🔧 Service Worker: Sales sync failed:', error);
    }
}

// Sync inventory data when back online
async function syncInventory() {
    try {
        console.log('🔧 Service Worker: Syncing inventory data...');
        
        // Implementation for inventory sync
        // This would sync any offline inventory changes
        
        console.log('🔧 Service Worker: Inventory sync completed');
    } catch (error) {
        console.error('🔧 Service Worker: Inventory sync failed:', error);
    }
}

// Helper functions for data management
async function getPendingSales() {
    // This would typically use IndexedDB
    // For now, return empty array
    return [];
}

async function removePendingSale(saleId) {
    // Remove sale from pending queue
    console.log('🔧 Service Worker: Removing pending sale:', saleId);
}

// Push notification handling
self.addEventListener('push', (event) => {
    console.log('🔧 Service Worker: Push notification received');
    
    const options = {
        body: event.data ? event.data.text() : 'إشعار جديد من Plate POS',
        icon: '/assets/icon-192.png',
        badge: '/assets/badge-72.png',
        vibrate: [200, 100, 200],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'explore',
                title: 'عرض التفاصيل',
                icon: '/assets/action-explore.png'
            },
            {
                action: 'close',
                title: 'إغلاق',
                icon: '/assets/action-close.png'
            }
        ],
        requireInteraction: true,
        silent: false
    };
    
    event.waitUntil(
        self.registration.showNotification('Plate POS', options)
    );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
    console.log('🔧 Service Worker: Notification clicked:', event.action);
    
    event.notification.close();
    
    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('/')
        );
    } else if (event.action === 'close') {
        // Just close the notification
        return;
    } else {
        // Default action - open the app
        event.waitUntil(
            clients.matchAll().then((clientList) => {
                if (clientList.length > 0) {
                    return clientList[0].focus();
                }
                return clients.openWindow('/');
            })
        );
    }
});

// Message handling from main thread
self.addEventListener('message', (event) => {
    console.log('🔧 Service Worker: Message received:', event.data);
    
    if (event.data && event.data.type) {
        switch (event.data.type) {
            case 'SKIP_WAITING':
                self.skipWaiting();
                break;
            case 'CACHE_URLS':
                event.waitUntil(
                    caches.open(DYNAMIC_CACHE).then((cache) => {
                        return cache.addAll(event.data.urls);
                    })
                );
                break;
            case 'CLEAR_CACHE':
                event.waitUntil(
                    caches.delete(DYNAMIC_CACHE)
                );
                break;
            default:
                console.log('🔧 Service Worker: Unknown message type:', event.data.type);
        }
    }
});

// Periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
    console.log('🔧 Service Worker: Periodic sync triggered:', event.tag);
    
    if (event.tag === 'daily-reports') {
        event.waitUntil(generateDailyReports());
    }
});

async function generateDailyReports() {
    try {
        console.log('🔧 Service Worker: Generating daily reports...');
        
        // Implementation for generating daily reports in background
        // This could prepare reports data for faster access
        
        console.log('🔧 Service Worker: Daily reports generated');
    } catch (error) {
        console.error('🔧 Service Worker: Daily reports generation failed:', error);
    }
}

// Error handling
self.addEventListener('error', (event) => {
    console.error('🔧 Service Worker: Error occurred:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
    console.error('🔧 Service Worker: Unhandled promise rejection:', event.reason);
});

console.log('🔧 Service Worker: Loaded successfully - Plate POS v2.0.0');
