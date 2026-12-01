// // Service Worker for background processing
// const CACHE_NAME = "trading-app-v1"
// const urlsToCache = ["/", "/static/js/bundle.js", "/static/css/main.css", "/manifest.json"]

// console.log("🚀 Service Worker starting up...")

// // Install event
// self.addEventListener("install", (event) => {
//     console.log("📦 Service Worker installing...")
//     event.waitUntil(
//         caches
//             .open(CACHE_NAME)
//             .then((cache) => {
//                 console.log("✅ Cache opened, adding URLs...")
//                 return cache.addAll(urlsToCache)
//             })
//             .then(() => {
//                 console.log("✅ Service Worker installed successfully")
//             })
//             .catch((error) => {
//                 console.error("❌ Service Worker install failed:", error)
//             }),
//     )
//     self.skipWaiting()
// })

// // Activate event
// self.addEventListener("activate", (event) => {
//     console.log("🔄 Service Worker activating...")
//     event.waitUntil(
//         caches
//             .keys()
//             .then((cacheNames) => {
//                 return Promise.all(
//                     cacheNames.map((cacheName) => {
//                         if (cacheName !== CACHE_NAME) {
//                             console.log("🗑️ Deleting old cache:", cacheName)
//                             return caches.delete(cacheName)
//                         }
//                     }),
//                 )
//             })
//             .then(() => {
//                 console.log("✅ Service Worker activated successfully")
//             }),
//     )
//     self.clients.claim()
// })

// // Background sync for trading signals
// self.addEventListener("sync", (event) => {
//     console.log("🔄 Background sync event:", event.tag)
//     if (event.tag === "trading-signals") {
//         event.waitUntil(processBackgroundSignals())
//     }
// })

// // Background fetch for WebSocket reconnection (fallback if backgroundfetch not supported)
// if ("backgroundfetch" in self) {
//     self.addEventListener("backgroundfetch", (event) => {
//         console.log("📡 Background fetch event:", event.tag)
//         if (event.tag === "websocket-reconnect") {
//             event.waitUntil(handleWebSocketReconnection())
//         }
//     })
// }

// // Message handling from main thread
// self.addEventListener("message", (event) => {
//     const { type, data } = event.data
//     console.log("📨 Service Worker received message:", type)

//     switch (type) {
//         case "INIT_PORT":
//             console.log("🔌 Initializing message port...")
//             // Store the port for future communication
//             break

//         case "KEEP_ALIVE":
//             console.log("💓 Keep-alive received")
//             // Respond to keep-alive ping
//             if (event.ports && event.ports[0]) {
//                 event.ports[0].postMessage({ type: "ALIVE", timestamp: Date.now() })
//             }
//             break

//         case "TEST_CONNECTION":
//             console.log("🧪 Test connection received")
//             // Send test response
//             sendMessageToClients({ type: "TEST_RESPONSE", timestamp: Date.now() })
//             break

//         case "PROCESS_SIGNALS":
//             console.log("📊 Process signals request received")
//             // Process trading signals in background
//             processSignalsInBackground(data)
//             break

//         case "WEBSOCKET_DATA":
//             console.log("📡 WebSocket data received")
//             // Handle WebSocket data when main thread is throttled
//             handleWebSocketData(data)
//             break

//         case "NOTIFICATION_REQUEST":
//             console.log("🔔 Notification request received")
//             // Show notification for trading signals
//             showTradingNotification(data)
//             break

//         case "BACKGROUND_MODE_ACTIVE":
//             console.log("🌙 Background mode activated")
//             break

//         case "FOREGROUND_MODE_ACTIVE":
//             console.log("☀️ Foreground mode activated")
//             break

//         default:
//             console.log("❓ Unknown message type:", type)
//     }
// })

// // Helper function to send messages to all clients
// async function sendMessageToClients(message) {
//     const clients = await self.clients.matchAll()
//     console.log(`📤 Sending message to ${clients.length} clients:`, message.type)
//     clients.forEach((client) => {
//         client.postMessage(message)
//     })
// }

// // Process trading signals in background
// async function processBackgroundSignals() {
//     console.log("📊 Processing background signals...")
//     try {
//         // Get stored candle data from IndexedDB
//         const candleData = await getStoredCandleData()

//         if (candleData && candleData.length > 0) {
//             console.log(`📈 Processing ${candleData.length} candles`)
//             // Process signals using stored algorithms
//             const signals = await processSignalsOffline(candleData)

//             // Store results for main thread
//             await storeSignalResults(signals)

//             // Notify main thread if it's active
//             await sendMessageToClients({
//                 type: "BACKGROUND_SIGNALS_PROCESSED",
//                 signals: signals,
//             })

//             console.log(`✅ Processed ${signals.length} background signals`)
//         } else {
//             console.log("⚠️ No candle data available for processing")
//         }
//     } catch (error) {
//         console.error("❌ Background signal processing failed:", error)
//     }
// }

// // Handle WebSocket reconnection
// async function handleWebSocketReconnection() {
//     console.log("🔄 Handling WebSocket reconnection...")
//     try {
//         // Attempt to reconnect WebSocket
//         await sendMessageToClients({
//             type: "WEBSOCKET_RECONNECT_REQUEST",
//         })
//         console.log("✅ WebSocket reconnection request sent")
//     } catch (error) {
//         console.error("❌ WebSocket reconnection failed:", error)
//     }
// }

// // Handle WebSocket data in background
// function handleWebSocketData(data) {
//     console.log("📡 Handling WebSocket data in background")
//     // Store data in IndexedDB for offline processing
//     storeWebSocketData(data)

//     // Forward to main thread if available
//     sendMessageToClients({
//         type: "WEBSOCKET_DATA_FORWARDED",
//         data: data,
//     })
// }

// // Show trading notification
// function showTradingNotification(data) {
//     console.log("🔔 Showing trading notification:", data.title)
//     const { title, body, icon, tag } = data

//     self.registration.showNotification(title, {
//         body: body,
//         icon: icon || "/icon-192x192.png",
//         tag: tag,
//         badge: "/badge-72x72.png",
//         vibrate: [200, 100, 200],
//         requireInteraction: true,
//         actions: [
//             {
//                 action: "view",
//                 title: "View Chart",
//                 icon: "/action-view.png",
//             },
//             {
//                 action: "dismiss",
//                 title: "Dismiss",
//                 icon: "/action-dismiss.png",
//             },
//         ],
//         data: data,
//     })
// }

// // Notification click handler
// self.addEventListener("notificationclick", (event) => {
//     console.log("🔔 Notification clicked:", event.action)
//     event.notification.close()

//     if (event.action === "view") {
//         // Open or focus the trading app
//         event.waitUntil(
//             self.clients.matchAll().then((clients) => {
//                 if (clients.length > 0) {
//                     // Focus existing window
//                     return clients[0].focus()
//                 } else {
//                     // Open new window
//                     return self.clients.openWindow("/")
//                 }
//             }),
//         )
//     }
// })

// // IndexedDB operations with proper error handling
// async function getStoredCandleData() {
//     console.log("💾 Getting stored candle data...")
//     return new Promise((resolve, reject) => {
//         try {
//             const request = indexedDB.open("TradingAppDB", 1)

//             request.onsuccess = (event) => {
//                 const db = event.target.result
//                 if (!db.objectStoreNames.contains("candleData")) {
//                     console.log("⚠️ No candleData store found")
//                     resolve([])
//                     return
//                 }

//                 const transaction = db.transaction(["candleData"], "readonly")
//                 const store = transaction.objectStore("candleData")
//                 const getRequest = store.getAll()

//                 getRequest.onsuccess = () => {
//                     const result = getRequest.result || []
//                     console.log(`✅ Retrieved ${result.length} candles from storage`)
//                     resolve(result)
//                 }
//                 getRequest.onerror = () => {
//                     console.log("⚠️ Error getting candles, returning empty array")
//                     resolve([])
//                 }
//             }

//             request.onerror = () => {
//                 console.log("⚠️ IndexedDB error, returning empty array")
//                 resolve([])
//             }

//             request.onupgradeneeded = (event) => {
//                 console.log("🔄 Upgrading IndexedDB...")
//                 const db = event.target.result
//                 if (!db.objectStoreNames.contains("candleData")) {
//                     db.createObjectStore("candleData", { keyPath: "time" })
//                 }
//                 if (!db.objectStoreNames.contains("signals")) {
//                     db.createObjectStore("signals", { keyPath: "id", autoIncrement: true })
//                 }
//             }
//         } catch (error) {
//             console.error("❌ IndexedDB error:", error)
//             resolve([])
//         }
//     })
// }

// async function storeWebSocketData(data) {
//     console.log("💾 Storing WebSocket data...")
//     return new Promise((resolve, reject) => {
//         try {
//             const request = indexedDB.open("TradingAppDB", 1)

//             request.onupgradeneeded = (event) => {
//                 const db = event.target.result
//                 if (!db.objectStoreNames.contains("candleData")) {
//                     db.createObjectStore("candleData", { keyPath: "time" })
//                 }
//                 if (!db.objectStoreNames.contains("signals")) {
//                     db.createObjectStore("signals", { keyPath: "id", autoIncrement: true })
//                 }
//             }

//             request.onsuccess = (event) => {
//                 const db = event.target.result
//                 const transaction = db.transaction(["candleData"], "readwrite")
//                 const store = transaction.objectStore("candleData")

//                 if (Array.isArray(data)) {
//                     data.forEach((item) => {
//                         try {
//                             store.put(item)
//                         } catch (putError) {
//                             console.warn("⚠️ Failed to store item:", putError)
//                         }
//                     })
//                 } else {
//                     try {
//                         store.put(data)
//                     } catch (putError) {
//                         console.warn("⚠️ Failed to store data:", putError)
//                     }
//                 }

//                 transaction.oncomplete = () => {
//                     console.log("✅ WebSocket data stored successfully")
//                     resolve()
//                 }
//                 transaction.onerror = () => {
//                     console.log("⚠️ Transaction error, but continuing")
//                     resolve()
//                 }
//             }

//             request.onerror = () => {
//                 console.log("⚠️ IndexedDB error, but continuing")
//                 resolve()
//             }
//         } catch (error) {
//             console.error("❌ Store WebSocket data error:", error)
//             resolve()
//         }
//     })
// }

// async function storeSignalResults(signals) {
//     console.log(`💾 Storing ${signals.length} signal results...`)
//     return new Promise((resolve, reject) => {
//         const request = indexedDB.open("TradingAppDB", 1)

//         request.onsuccess = (event) => {
//             const db = event.target.result
//             const transaction = db.transaction(["signals"], "readwrite")
//             const store = transaction.objectStore("signals")

//             signals.forEach((signal) => {
//                 store.put({
//                     ...signal,
//                     timestamp: Date.now(),
//                     processed: true,
//                 })
//             })

//             transaction.oncomplete = () => {
//                 console.log("✅ Signal results stored successfully")
//                 resolve()
//             }
//             transaction.onerror = () => reject(transaction.error)
//         }

//         request.onerror = () => reject(request.error)
//     })
// }

// // Simplified signal processing for background
// async function processSignalsOffline(candleData) {
//     console.log(`📊 Processing ${candleData.length} candles offline...`)
//     const signals = []

//     if (candleData.length < 50) {
//         console.log("⚠️ Not enough candles for processing")
//         return signals
//     }

//     // Simple RSI calculation
//     const rsiData = calculateSimpleRSI(candleData)

//     // Detect basic patterns
//     for (let i = 20; i < candleData.length - 1; i++) {
//         const current = candleData[i]
//         const prev = candleData[i - 1]
//         const rsi = rsiData[i]

//         // Simple overbought/oversold signals
//         if (rsi < 30 && current.close > prev.close) {
//             signals.push({
//                 type: "oversold_bounce",
//                 time: current.time,
//                 price: current.close,
//                 rsi: rsi,
//                 confidence: 0.6,
//             })
//         } else if (rsi > 70 && current.close < prev.close) {
//             signals.push({
//                 type: "overbought_drop",
//                 time: current.time,
//                 price: current.close,
//                 rsi: rsi,
//                 confidence: 0.6,
//             })
//         }
//     }

//     console.log(`✅ Generated ${signals.length} offline signals`)
//     return signals
// }

// function calculateSimpleRSI(data, period = 14) {
//     const rsi = []

//     for (let i = period; i < data.length; i++) {
//         let gains = 0
//         let losses = 0

//         for (let j = i - period + 1; j <= i; j++) {
//             const change = data[j].close - data[j - 1].close
//             if (change > 0) gains += change
//             else losses -= change
//         }

//         const avgGain = gains / period
//         const avgLoss = losses / period
//         const rs = avgLoss === 0 ? 100 : avgGain / avgLoss

//         rsi.push(100 - 100 / (1 + rs))
//     }

//     return rsi
// }

// async function processSignalsInBackground(data) {
//     console.log("📊 Processing signals in background with data:", data)
//     try {
//         // Store the received data
//         if (typeof localStorage !== "undefined") {
//             localStorage.setItem("backgroundSignals", JSON.stringify(data))
//         }

//         // Send a notification
//         self.registration.showNotification("New Signals Received", {
//             body: "Signals are being processed in the background.",
//             icon: "/icon-192x192.png",
//         })

//         console.log("✅ Background signal processing completed")
//     } catch (error) {
//         console.error("❌ Error processing signals in background:", error)
//     }
// }

// console.log("✅ Service Worker script loaded successfully")
