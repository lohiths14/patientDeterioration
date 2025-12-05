// Service Worker for Patient Deterioration Predictor PWA
// Provides offline support, caching, and background sync

const CACHE_NAME = 'patient-predictor-v1';
const RUNTIME_CACHE = 'patient-predictor-runtime-v1';

// Assets to cache on install
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/icons/icon-192x192.png',
    '/icons/icon-512x512.png'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[ServiceWorker] Pre-caching static assets');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// Activate event - cleanup old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((cacheName) => {
                        return cacheName !== CACHE_NAME && cacheName !== RUNTIME_CACHE;
                    })
                    .map((cacheName) => {
                        console.log('[ServiceWorker] Removing old cache:', cacheName);
                        return caches.delete(cacheName);
                    })
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch event - network first with cache fallback for API, cache first for assets
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }

    // Handle API requests - Network first with cache fallback
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    // Clone the response before caching
                    const responseClone = response.clone();

                    // Only cache successful responses
                    if (response.status === 200) {
                        caches.open(RUNTIME_CACHE).then((cache) => {
                            cache.put(request, responseClone);
                        });
                    }

                    return response;
                })
                .catch(() => {
                    // Network failed, try cache
                    return caches.match(request).then((cachedResponse) => {
                        if (cachedResponse) {
                            console.log('[ServiceWorker] Serving from cache:', request.url);
                            return cachedResponse;
                        }

                        // Return offline page for API failures
                        return new Response(
                            JSON.stringify({
                                error: 'Offline',
                                message: 'You are currently offline. Please check your connection.'
                            }),
                            {
                                status: 503,
                                statusText: 'Service Unavailable',
                                headers: new Headers({
                                    'Content-Type': 'application/json'
                                })
                            }
                        );
                    });
                })
        );
        return;
    }

    // Handle static assets - Cache first with network fallback
    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
                // Return cached version and update cache in background
                fetch(request).then((response) => {
                    if (response.status === 200) {
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(request, response);
                        });
                    }
                }).catch(() => {
                    // Network error, ignore
                });

                return cachedResponse;
            }

            // Not in cache, fetch from network
            return fetch(request).then((response) => {
                // Cache successful responses
                if (response.status === 200) {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(request, responseClone);
                    });
                }

                return response;
            });
        })
    );
});

// Background sync for vitals updates when back online
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-vitals') {
        event.waitUntil(syncVitals());
    }
});

async function syncVitals() {
    try {
        // Get pending vitals updates from IndexedDB
        const db = await openDB();
        const pendingUpdates = await getPendingUpdates(db);

        // Send each update to server
        for (const update of pendingUpdates) {
            try {
                const response = await fetch('/api/vitals/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(update.data)
                });

                if (response.ok) {
                    await deletePendingUpdate(db, update.id);
                }
            } catch (error) {
                console.error('[ServiceWorker] Failed to sync update:', error);
            }
        }
    } catch (error) {
        console.error('[ServiceWorker] Sync failed:', error);
    }
}

/**
 * Push notification handler
 * Validates: Requirements 1.4 - Service Worker receives and displays push notifications even when browser is closed
 * 
 * Expected payload structure from WebPushProvider:
 * {
 *   title: string,
 *   body: string,
 *   icon?: string,
 *   badge?: string,
 *   tag?: string,
 *   data?: {
 *     alertId?: string,
 *     patientId?: string,
 *     patientName?: string,
 *     roomNumber?: string,
 *     priority?: string,
 *     alertType?: string,
 *     url?: string
 *   },
 *   actions?: Array<{ action: string, title: string }>,
 *   requireInteraction?: boolean
 * }
 */
self.addEventListener('push', (event) => {
    console.log('[ServiceWorker] Push notification received');
    
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (e) {
        console.error('[ServiceWorker] Failed to parse push data:', e);
        data = { title: 'Patient Alert', body: event.data ? event.data.text() : 'New alert received' };
    }

    const title = data.title || 'Patient Alert';
    
    // Build notification options with all required content
    // Validates: Requirements 1.2 - includes alert priority, patient name, room number, and alert type
    const options = {
        body: data.body || 'New patient alert received',
        icon: data.icon || '/icons/icon-192x192.png',
        badge: data.badge || '/icons/badge-72x72.png',
        vibrate: [200, 100, 200, 100, 200], // Attention-grabbing pattern for critical alerts
        data: {
            ...data.data,
            timestamp: Date.now(),
            url: data.data?.url || (data.data?.patientId ? `/patient/${data.data.patientId}` : '/dashboard')
        },
        actions: data.actions || [
            {
                action: 'view',
                title: 'View Patient'
            },
            {
                action: 'acknowledge',
                title: 'Acknowledge'
            }
        ],
        // Critical alerts require user interaction
        requireInteraction: data.requireInteraction || data.data?.priority === 'critical',
        // Use alertId as tag to prevent duplicate notifications
        tag: data.tag || data.data?.alertId || `alert-${Date.now()}`,
        // Renotify even if same tag (for updated alerts)
        renotify: true,
        // Show timestamp
        timestamp: Date.now()
    };

    console.log('[ServiceWorker] Showing notification:', title, options);

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

/**
 * Notification click handler
 * Validates: Requirements 1.3 - clicking notification navigates to relevant patient detail page
 */
self.addEventListener('notificationclick', (event) => {
    console.log('[ServiceWorker] Notification clicked:', event.action);
    
    event.notification.close();

    const notificationData = event.notification.data || {};
    
    // Determine the URL to navigate to based on action and data
    let targetUrl = '/dashboard';
    
    if (event.action === 'view' || event.action === '') {
        // View action or direct click - navigate to patient detail page if available
        if (notificationData.patientId) {
            targetUrl = `/patient/${notificationData.patientId}`;
        } else if (notificationData.url) {
            targetUrl = notificationData.url;
        }
    } else if (event.action === 'acknowledge') {
        // Acknowledge action - could navigate to alert acknowledgment
        // For now, navigate to patient page with alert context
        if (notificationData.patientId) {
            targetUrl = `/patient/${notificationData.patientId}?acknowledge=${notificationData.alertId || ''}`;
        }
    }

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then((clientList) => {
                // Try to find an existing window with the target URL
                for (const client of clientList) {
                    const clientUrl = new URL(client.url);
                    if (clientUrl.pathname === targetUrl.split('?')[0] && 'focus' in client) {
                        return client.focus();
                    }
                }
                
                // Try to find any existing window and navigate it
                for (const client of clientList) {
                    if ('focus' in client && 'navigate' in client) {
                        return client.focus().then(() => client.navigate(targetUrl));
                    }
                }

                // No existing window, open a new one
                if (clients.openWindow) {
                    return clients.openWindow(targetUrl);
                }
            })
    );
});

/**
 * Notification close handler - for analytics/logging
 */
self.addEventListener('notificationclose', (event) => {
    console.log('[ServiceWorker] Notification closed without action');
    // Could send analytics event here if needed
});

// Helper functions for IndexedDB
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('patient-predictor-sync', 1);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('pending-updates')) {
                db.createObjectStore('pending-updates', { keyPath: 'id', autoIncrement: true });
            }
        };
    });
}

function getPendingUpdates(db) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['pending-updates'], 'readonly');
        const store = transaction.objectStore('pending-updates');
        const request = store.getAll();

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });
}

function deletePendingUpdate(db, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['pending-updates'], 'readwrite');
        const store = transaction.objectStore('pending-updates');
        const request = store.delete(id);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
    });
}
