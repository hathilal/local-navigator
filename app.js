// Create animated particles
function createParticles() {
    const particles = document.getElementById('particles');
    for (let i = 0; i < 40; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 15 + 's';
        particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
        particles.appendChild(particle);
    }
}
createParticles();

// Global variables
let currentLat = parseFloat(document.getElementById('userLat').value);
let currentLon = parseFloat(document.getElementById('userLon').value);
let allPlaces = [];
let currentCategory = 'all';
let maxDistance = 5000; // Default 5km
let map;
let markers = [];
let userMarker;
let userId = 'user_' + Math.random().toString(36).substr(2, 9);
let sessionRef;

// LocalStorage keys
const FAVORITES_KEY = 'local_navigator_favorites';
const SEARCHES_KEY = 'local_navigator_searches';
const THEME_KEY = 'local_navigator_theme';

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    loadTheme();
    initMap();
    trackUserSession();
    loadPlaces();
    updateQuickStats();
});

// Theme Management
function loadTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        document.getElementById('themeIcon').textContent = '☀️';
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    document.getElementById('themeIcon').textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}

// Initialize Map
function initMap() {
    map = L.map('map').setView([currentLat, currentLon], 13);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '© CartoDB © OpenStreetMap',
        maxZoom: 19,
        subdomains: 'abcd'
    }).addTo(map);

    userMarker = L.circleMarker([currentLat, currentLon], {
        radius: 12,
        fillColor: "#00f2fe",
        color: "#ffffff",
        weight: 3,
        opacity: 1,
        fillOpacity: 1
    }).addTo(map);

    userMarker.bindPopup("<b>📍 You are here</b>");
    
    // Pulsing animation
    setInterval(() => {
        userMarker.setRadius(userMarker.getRadius() === 12 ? 14 : 12);
    }, 1000);
}

// Track user session
function trackUserSession() {
    if (typeof db === 'undefined') return;
    
    sessionRef = db.collection('user_sessions').doc(userId);
    
    function updateSession() {
        sessionRef.set({
            userId: userId,
            latitude: currentLat,
            longitude: currentLon,
            active: true,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(err => console.log('Session tracking unavailable'));
    }

    updateSession();
    setInterval(updateSession, 30000);

    window.addEventListener('beforeunload', () => {
        sessionRef.update({ active: false }).catch(() => {});
    });
}

// Calculate distance
function getDistanceInMeters(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
}

// Load places
function loadPlaces() {
    if (typeof db === 'undefined') {
        // Demo mode with sample data
        loadDemoData();
        return;
    }

    db.collection('campaigns')
        .where('active', '==', true)
        .onSnapshot((snapshot) => {
            allPlaces = [];
            
            snapshot.forEach((doc) => {
                const data = doc.data();
                const distance = getDistanceInMeters(
                    currentLat, currentLon,
                    data.latitude, data.longitude
                );

                allPlaces.push({
                    id: doc.id,
                    ...data,
                    distance: distance
                });
            });

            allPlaces.sort((a, b) => a.distance - b.distance);
            displayPlaces();
            updateMapMarkers();
            updateQuickStats();
        }, (error) => {
            console.log('Firebase unavailable, loading demo data');
            loadDemoData();
        });
}

// Demo data for testing without Firebase
function loadDemoData() {
    allPlaces = [
        {
            id: 'demo1',
            name: 'Starbucks Downtown',
            category: 'cafe',
            message: 'Best coffee in town! Free WiFi available.',
            latitude: 28.6200,
            longitude: 77.2100,
            address: '123 Main Street, Delhi',
            phone: '+91 9876543210',
            website: 'https://starbucks.com',
            radius: 5000,
            bookingEnabled: true,
            active: true,
            distance: 0
        },
        {
            id: 'demo2',
            name: 'PVR Cinemas',
            category: 'theater',
            message: 'Latest movies with premium experience!',
            latitude: 28.6300,
            longitude: 77.2200,
            address: '456 Cinema Road, Delhi',
            phone: '+91 9876543211',
            radius: 5000,
            bookingEnabled: true,
            active: true,
            distance: 0
        },
        {
            id: 'demo3',
            name: 'The Grand Restaurant',
            category: 'restaurant',
            message: 'Fine dining experience with live music!',
            latitude: 28.6100,
            longitude: 77.2000,
            address: '789 Food Street, Delhi',
            phone: '+91 9876543212',
            website: 'https://grandrestaurant.com',
            radius: 5000,
            bookingEnabled: true,
            active: true,
            distance: 0
        }
    ];

    allPlaces.forEach(place => {
        place.distance = getDistanceInMeters(
            currentLat, currentLon,
            place.latitude, place.longitude
        );
    });

    allPlaces.sort((a, b) => a.distance - b.distance);
    displayPlaces();
    updateMapMarkers();
    updateQuickStats();
}

// Favorites Management
function getFavorites() {
    const favorites = localStorage.getItem(FAVORITES_KEY);
    return favorites ? JSON.parse(favorites) : [];
}

function saveFavorites(favorites) {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    updateQuickStats();
}

function toggleFavorite(placeId) {
    let favorites = getFavorites();
    const index = favorites.indexOf(placeId);
    
    if (index > -1) {
        favorites.splice(index, 1);
    } else {
        favorites.push(placeId);
    }
    
    saveFavorites(favorites);
    displayPlaces();
}

function isFavorite(placeId) {
    return getFavorites().includes(placeId);
}

function clearFavorites() {
    if (confirm('Clear all favorites?')) {
        saveFavorites([]);
        displayPlaces();
        document.getElementById('favoritesSection').style.display = 'none';
    }
}

function showFavorites() {
    const favorites = getFavorites();
    const favSection = document.getElementById('favoritesSection');
    const favList = document.getElementById('favoritesList');
    
    if (favorites.length === 0) {
        alert('No favorites yet! Click the heart icon on places to save them.');
        return;
    }
    
    favSection.style.display = 'block';
    favList.innerHTML = '';
    
    const favPlaces = allPlaces.filter(p => favorites.includes(p.id));
    
    favPlaces.forEach(place => {
        favList.appendChild(createPlaceCard(place));
    });
    
    favSection.scrollIntoView({ behavior: 'smooth' });
}

// Search History
function saveSearch(query) {
    let searches = localStorage.getItem(SEARCHES_KEY);
    searches = searches ? JSON.parse(searches) : [];
    
    if (!searches.includes(query)) {
        searches.unshift(query);
        if (searches.length > 10) searches = searches.slice(0, 10);
        localStorage.setItem(SEARCHES_KEY, JSON.stringify(searches));
        updateQuickStats();
    }
}

// Update Quick Stats
function updateQuickStats() {
    const nearbyPlaces = allPlaces.filter(p => p.distance <= maxDistance);
    document.getElementById('nearbyCount').textContent = nearbyPlaces.length;
    document.getElementById('favoritesCount').textContent = getFavorites().length;
    
    const searches = localStorage.getItem(SEARCHES_KEY);
    document.getElementById('searchCount').textContent = searches ? JSON.parse(searches).length : 0;
}

// Distance Filter
function setDistanceFilter(km) {
    maxDistance = km * 1000;
    document.querySelectorAll('.btn-filter-distance').forEach(btn => btn.classList.remove('active'));
    document.getElementById('dist-' + (km === 999 ? 'all' : km)).classList.add('active');
    displayPlaces();
    updateMapMarkers();
    updateQuickStats();
}

// Display places
function displayPlaces() {
    const placesList = document.getElementById('placesList');
    placesList.innerHTML = '';

    let filtered = allPlaces;
    if (currentCategory !== 'all') {
        filtered = allPlaces.filter(p => p.category === currentCategory);
    }

    filtered = filtered.filter(p => p.distance <= (maxDistance === 999000 ? p.radius : Math.min(maxDistance, p.radius)));

    if (filtered.length === 0) {
        placesList.innerHTML = '<p class="empty">🔍 No places found nearby. Try adjusting your location, distance filter, or exploring different categories!</p>';
        return;
    }

    filtered.forEach(place => {
        placesList.appendChild(createPlaceCard(place));
    });
}

// Create place card element
function createPlaceCard(place) {
    const categoryEmoji = {
        'cafe': '☕', 'restaurant': '🍽️', 'mall': '🛍️',
        'theater': '🎬', 'hospital': '🏥', 'salon': '💇',
        'gym': '💪', 'other': '📍'
    };

    const placeEl = document.createElement('div');
    placeEl.className = 'place-card';
    
    const favoriteClass = isFavorite(place.id) ? 'active' : '';
    const favoriteIcon = isFavorite(place.id) ? '❤️' : '🤍';
    
    placeEl.innerHTML = `
        <div class="place-header">
            <h3>${categoryEmoji[place.category] || '📍'} ${place.name}</h3>
            <span class="distance-badge">${(place.distance / 1000).toFixed(2)} km</span>
        </div>
        <p class="place-description">${place.message}</p>
        ${place.address ? `<p class="place-info">📍 ${place.address}</p>` : ''}
        ${place.phone ? `<p class="place-info">📞 <a href="tel:${place.phone}">${place.phone}</a></p>` : ''}
        ${place.website ? `<p class="place-info">🌐 <a href="${place.website}" target="_blank">Visit Website</a></p>` : ''}
        <div class="place-actions">
            <button onclick="toggleFavorite('${place.id}')" class="btn-favorite ${favoriteClass}">${favoriteIcon} Favorite</button>
            <button onclick="showDirections(${place.latitude}, ${place.longitude})" class="btn-secondary btn-small">🗺️ Directions</button>
            <button onclick="sharePlace('${place.id}')" class="btn-secondary btn-small">📤 Share</button>
            ${place.bookingEnabled ? `<button onclick="openBooking('${place.id}', '${place.name}', '${place.category}')" class="btn-primary btn-small">📅 Book Now</button>` : ''}
        </div>
    `;
    
    return placeEl;
}

// Update map markers
function updateMapMarkers() {
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    const maxDist = maxDistance === 999000 ? Infinity : maxDistance;

    allPlaces.forEach((place) => {
        if (place.distance <= Math.min(maxDist, place.radius)) {
            const markerColor = getMarkerColor(place.category);
            
            const marker = L.circleMarker([place.latitude, place.longitude], {
                radius: 10,
                fillColor: markerColor,
                color: "#ffffff",
                weight: 2,
                opacity: 1,
                fillOpacity: 0.9
            }).addTo(map);

            marker.bindPopup(`
                <div style="padding: 12px; min-width: 220px; background: rgba(10, 14, 39, 0.95); color: white; border-radius: 8px;">
                    <h3 style="margin: 0 0 10px 0; font-size: 16px;">${place.name}</h3>
                    <p style="margin: 5px 0; font-size: 14px; color: #a0aec0;">${place.message}</p>
                    <p style="margin: 5px 0; font-weight: bold; color: ${markerColor}; font-size: 14px;">
                        📏 ${(place.distance / 1000).toFixed(2)} km away
                    </p>
                </div>
            `);

            marker.on('mouseover', function() { this.setRadius(14); });
            marker.on('mouseout', function() { this.setRadius(10); });

            markers.push(marker);
        }
    });
}

function getMarkerColor(category) {
    const colors = {
        'cafe': '#D2691E', 'restaurant': '#FF4444', 'mall': '#9B59B6',
        'theater': '#E91E63', 'hospital': '#27AE60', 'salon': '#F39C12',
        'gym': '#E67E22', 'other': '#3498DB'
    };
    return colors[category] || '#3498DB';
}

// Update location
window.updateLocation = function() {
    currentLat = parseFloat(document.getElementById('userLat').value);
    currentLon = parseFloat(document.getElementById('userLon').value);
    
    userMarker.setLatLng([currentLat, currentLon]);
    map.setView([currentLat, currentLon], 13);
    
    allPlaces.forEach(place => {
        place.distance = getDistanceInMeters(currentLat, currentLon, place.latitude, place.longitude);
    });
    allPlaces.sort((a, b) => a.distance - b.distance);
    
    displayPlaces();
    updateMapMarkers();
    updateQuickStats();
    
    if (sessionRef) {
        sessionRef.update({
            latitude: currentLat,
            longitude: currentLon,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});
    }
};

// Get GPS location
window.getCurrentLocation = function() {
    if (navigator.geolocation) {
        const btn = event.target;
        btn.innerHTML = '<span class="loading"></span> Getting location...';
        btn.disabled = true;

        navigator.geolocation.getCurrentPosition((position) => {
            currentLat = position.coords.latitude;
            currentLon = position.coords.longitude;
            document.getElementById('userLat').value = currentLat.toFixed(6);
            document.getElementById('userLon').value = currentLon.toFixed(6);
            updateLocation();
            
            btn.innerHTML = '✅ Location Updated!';
            setTimeout(() => {
                btn.innerHTML = '🌐 Use My GPS';
                btn.disabled = false;
            }, 2000);
        }, (error) => {
            alert('❌ Could not get location: ' + error.message);
            btn.innerHTML = '🌐 Use My GPS';
            btn.disabled = false;
        });
    } else {
        alert('❌ Geolocation not supported by your browser');
    }
};

// Share My Location
window.shareMyLocation = function() {
    const shareText = `📍 I'm at: ${currentLat.toFixed(4)}, ${currentLon.toFixed(4)}\n\nView on map: https://www.google.com/maps?q=${currentLat},${currentLon}`;
    
    if (navigator.share) {
        navigator.share({
            title: 'My Location',
            text: shareText
        }).catch(() => copyToClipboard(shareText));
    } else {
        copyToClipboard(shareText);
    }
};

// Share Place
window.sharePlace = function(placeId) {
    const place = allPlaces.find(p => p.id === placeId);
    if (!place) return;
    
    const shareModal = document.getElementById('shareModal');
    const shareContent = document.getElementById('shareContent');
    
    const shareText = `📍 ${place.name}\n\n${place.message}\n\n📏 ${(place.distance/1000).toFixed(2)} km away\n📍 ${place.address || 'View on map'}\n\nLocation: https://www.google.com/maps?q=${place.latitude},${place.longitude}`;
    
    shareContent.innerHTML = `
        <h3 style="color: var(--text-primary); margin-bottom: 20px;">Share "${place.name}"</h3>
        <textarea readonly style="width: 100%; height: 200px; padding: 15px; border-radius: 12px; border: 2px solid var(--border-glass); background: var(--card-bg); color: var(--text-primary); font-family: inherit; margin-bottom: 20px;">${shareText}</textarea>
        <div class="button-group">
            <button onclick="copyShareText('${placeId}')" class="btn-primary">📋 Copy to Clipboard</button>
            ${navigator.share ? `<button onclick="nativeShare('${placeId}')" class="btn-success">📤 Share</button>` : ''}
            <button onclick="closeShareModal()" class="btn-secondary">Close</button>
        </div>
    `;
    
    shareModal.style.display = 'block';
};

window.copyShareText = function(placeId) {
    const place = allPlaces.find(p => p.id === placeId);
    const shareText = `📍 ${place.name}\n\n${place.message}\n\n📏 ${(place.distance/1000).toFixed(2)} km away\n📍 ${place.address || 'View on map'}\n\nLocation: https://www.google.com/maps?q=${place.latitude},${place.longitude}`;
    
    copyToClipboard(shareText);
};

window.nativeShare = function(placeId) {
    const place = allPlaces.find(p => p.id === placeId);
    const shareText = `📍 ${place.name}\n\n${place.message}\n\n📏 ${(place.distance/1000).toFixed(2)} km away\n📍 ${place.address || ''}\n\nLocation: https://www.google.com/maps?q=${place.latitude},${place.longitude}`;
    
    navigator.share({
        title: place.name,
        text: shareText
    }).catch(() => {});
    
    closeShareModal();
};

window.closeShareModal = function() {
    document.getElementById('shareModal').style.display = 'none';
};

// Export places
window.exportPlaces = function() {
    const filtered = allPlaces.filter(p => p.distance <= (maxDistance === 999000 ? p.radius : Math.min(maxDistance, p.radius)));
    
    if (currentCategory !== 'all') {
        filtered = filtered.filter(p => p.category === currentCategory);
    }
    
    let exportText = '🗺️ LOCAL NAVIGATOR - PLACES LIST\n';
    exportText += `📍 Your Location: ${currentLat.toFixed(4)}, ${currentLon.toFixed(4)}\n`;
    exportText += `📏 Distance Filter: ${maxDistance === 999000 ? 'All' : (maxDistance/1000) + 'km'}\n`;
    exportText += `🏷️ Category: ${currentCategory === 'all' ? 'All Places' : currentCategory}\n`;
    exportText += `📊 Found: ${filtered.length} places\n\n`;
    exportText += '='.repeat(50) + '\n\n';
    
    filtered.forEach((place, i) => {
        exportText += `${i+1}. ${place.name}\n`;
        exportText += `   Category: ${place.category}\n`;
        exportText += `   Distance: ${(place.distance/1000).toFixed(2)} km\n`;
        exportText += `   Description: ${place.message}\n`;
        if (place.address) exportText += `   Address: ${place.address}\n`;
        if (place.phone) exportText += `   Phone: ${place.phone}\n`;
        if (place.website) exportText += `   Website: ${place.website}\n`;
        exportText += `   Map: https://www.google.com/maps?q=${place.latitude},${place.longitude}\n`;
        exportText += '\n';
    });
    
    copyToClipboard(exportText);
};

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        alert('✅ Copied to clipboard!');
    }).catch(() => {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('✅ Copied to clipboard!');
    });
}

// Category filter
window.filterByCategory = function(category) {
    currentCategory = category;
    document.querySelectorAll('.btn-category').forEach(btn => btn.classList.remove('active'));
    document.getElementById('cat-' + category).classList.add('active');
    displayPlaces();
};

// Show directions
window.showDirections = function(lat, lng) {
    const url = `https://www.google.com/maps/dir/?api=1&origin=${currentLat},${currentLon}&destination=${lat},${lng}`;
    window.open(url, '_blank');
};

// AI Chat
window.sendChatMessage = async function() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message) return;

    addChatMessage(message, 'user');
    input.value = '';
    
    saveSearch(message);

    const response = await processAIQuery(message);
    setTimeout(() => addChatMessage(response, 'bot'), 500);
};

window.handleChatKeypress = function(event) {
    if (event.key === 'Enter') {
        sendChatMessage();
    }
};

function addChatMessage(text, type) {
    const chatContainer = document.getElementById('chatContainer');
    const messageEl = document.createElement('div');
    messageEl.className = `chat-message ${type}-message`;
    messageEl.innerHTML = `<strong>${type === 'user' ? 'You' : 'AI Navigator'}:</strong><p>${text}</p>`;
    chatContainer.appendChild(messageEl);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

async function processAIQuery(query) {
    const lowerQuery = query.toLowerCase();
    const maxDist = maxDistance === 999000 ? Infinity : maxDistance;

    const findCategory = (keywords, category, categoryName) => {
        if (keywords.some(k => lowerQuery.includes(k))) {
            const places = allPlaces.filter(p => p.category === category && p.distance <= Math.min(maxDist, p.radius));
            if (places.length === 0) return `😔 Sorry, I couldn't find any ${categoryName} within ${maxDistance === 999000 ? 'your area' : (maxDistance/1000) + 'km'}. Try increasing the distance filter!`;
            const nearest = places[0];
            const list = places.slice(0, 3).map(p => `<strong>${p.name}</strong> (${(p.distance/1000).toFixed(2)}km away)`).join(', ');
            return `✨ Found ${places.length} amazing ${categoryName} nearby! Here are the closest ones: ${list}. Scroll down to see all details and book!`;
        }
        return null;
    };

    return findCategory(['cafe', 'coffee', 'espresso', 'latte'], 'cafe', 'cafes') ||
           findCategory(['restaurant', 'food', 'eat', 'dinner', 'lunch', 'meal'], 'restaurant', 'restaurants') ||
           findCategory(['mall', 'shopping', 'shop', 'store'], 'mall', 'shopping malls') ||
           findCategory(['theater', 'cinema', 'movie', 'film'], 'theater', 'theaters') ||
           findCategory(['hospital', 'doctor', 'clinic', 'medical', 'health'], 'hospital', 'hospitals') ||
           findCategory(['salon', 'spa', 'haircut', 'beauty', 'massage'], 'salon', 'salons & spas') ||
           findCategory(['gym', 'fitness', 'workout', 'exercise', 'training'], 'gym', 'gyms') ||
           (lowerQuery.includes('book') || lowerQuery.includes('reservation') || lowerQuery.includes('appointment')
               ? `📅 Great! I found ${allPlaces.filter(p => p.bookingEnabled && p.distance <= Math.min(maxDist, p.radius)).length} places where you can make bookings. Look for the "📅 Book Now" buttons below!`
               : `🌟 I found ${allPlaces.filter(p => p.distance <= Math.min(maxDist, p.radius)).length} wonderful places nearby! Try asking specific questions like: "find cafes", "show restaurants", "where can I watch movies", or click on a category above!`);
}

// Booking functions
window.openBooking = function(placeId, placeName, category) {
    const modal = document.getElementById('bookingModal');
    const content = document.getElementById('bookingContent');

    const forms = {
        theater: `
            <form onsubmit="submitBooking(event, '${placeId}', '${placeName}', 'theater')">
                <h3 style="color: var(--text-primary);">🎬 Book Seats at ${placeName}</h3>
                <div class="form-group">
                    <label>Select Movie:</label>
                    <select required>
                        <option value="">Choose a movie</option>
                        <option>Avatar 3: The Seed Bearer</option>
                        <option>Avengers: Secret Wars</option>
                        <option>The Matrix: Resurrections II</option>
                        <option>Dune: Part Three</option>
                        <option>Spider-Man: Beyond the Spider-Verse</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Show Time:</label>
                    <select required>
                        <option value="">Choose time</option>
                        <option>🌅 10:00 AM - Morning Show</option>
                        <option>☀️ 1:00 PM - Matinee</option>
                        <option>🌤️ 4:00 PM - Evening Show</option>
                        <option>🌆 7:00 PM - Prime Time</option>
                        <option>🌙 10:00 PM - Night Show</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Number of Seats:</label>
                    <input type="number" min="1" max="10" value="2" required>
                </div>
                <div class="form-group">
                    <label>Your Name:</label>
                    <input type="text" required placeholder="Full name">
                </div>
                <div class="form-group">
                    <label>Phone Number:</label>
                    <input type="tel" required placeholder="+91 9876543210">
                </div>
                <button type="submit" class="btn-primary">🎫 Confirm Booking</button>
            </form>
        `,
        cafe: `
            <form onsubmit="submitBooking(event, '${placeId}', '${placeName}', 'table')">
                <h3 style="color: var(--text-primary);">☕ Reserve Table at ${placeName}</h3>
                <div class="form-group">
                    <label>Date:</label>
                    <input type="date" required>
                </div>
                <div class="form-group">
                    <label>Time:</label>
                    <input type="time" required>
                </div>
                <div class="form-group">
                    <label>Number of People:</label>
                    <input type="number" min="1" max="20" value="2" required>
                </div>
                <div class="form-group">
                    <label>Your Name:</label>
                    <input type="text" required placeholder="Full name">
                </div>
                <div class="form-group">
                    <label>Phone Number:</label>
                    <input type="tel" required placeholder="+91 9876543210">
                </div>
                <div class="form-group">
                    <label>Special Requests:</label>
                    <textarea placeholder="Window seat, birthday celebration, dietary preferences, etc."></textarea>
                </div>
                <button type="submit" class="btn-primary">✨ Confirm Reservation</button>
            </form>
        `,
        restaurant: `
            <form onsubmit="submitBooking(event, '${placeId}', '${placeName}', 'table')">
                <h3 style="color: var(--text-primary);">🍽️ Reserve Table at ${placeName}</h3>
                <div class="form-group">
                    <label>Date:</label>
                    <input type="date" required>
                </div>
                <div class="form-group">
                    <label>Time:</label>
                    <input type="time" required>
                </div>
                <div class="form-group">
                    <label>Number of People:</label>
                    <input type="number" min="1" max="20" value="2" required>
                </div>
                <div class="form-group">
                    <label>Your Name:</label>
                    <input type="text" required placeholder="Full name">
                </div>
                <div class="form-group">
                    <label>Phone Number:</label>
                    <input type="tel" required placeholder="+91 9876543210">
                </div>
                <div class="form-group">
                    <label>Special Requests:</label>
                    <textarea placeholder="Occasion, dietary restrictions, seating preferences, etc."></textarea>
                </div>
                <button type="submit" class="btn-primary">🎉 Confirm Reservation</button>
            </form>
        `,
        salon: `
            <form onsubmit="submitBooking(event, '${placeId}', '${placeName}', 'appointment')">
                <h3 style="color: var(--text-primary);">💇 Book Appointment at ${placeName}</h3>
                <div class="form-group">
                    <label>Service Type:</label>
                    <select required>
                        <option value="">Choose service</option>
                        <option>✂️ Haircut & Styling</option>
                        <option>🎨 Hair Coloring</option>
                        <option>💆 Spa Treatment</option>
                        <option>💅 Manicure & Pedicure</option>
                        <option>✨ Facial Treatment</option>
                        <option>💇 Complete Makeover</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Preferred Date:</label>
                    <input type="date" required>
                </div>
                <div class="form-group">
                    <label>Preferred Time:</label>
                    <input type="time" required>
                </div>
                <div class="form-group">
                    <label>Your Name:</label>
                    <input type="text" required placeholder="Full name">
                </div>
                <div class="form-group">
                    <label>Phone Number:</label>
                    <input type="tel" required placeholder="+91 9876543210">
                </div>
                <div class="form-group">
                    <label>Notes:</label>
                    <textarea placeholder="Any specific requirements or preferences"></textarea>
                </div>
                <button type="submit" class="btn-primary">💫 Confirm Appointment</button>
            </form>
        `,
        hospital: `
            <form onsubmit="submitBooking(event, '${placeId}', '${placeName}', 'appointment')">
                <h3 style="color: var(--text-primary);">🏥 Book Appointment at ${placeName}</h3>
                <div class="form-group">
                    <label>Appointment Type:</label>
                    <select required>
                        <option value="">Choose type</option>
                        <option>🩺 General Consultation</option>
                        <option>💊 Follow-up Visit</option>
                        <option>🔬 Diagnostic Tests</option>
                        <option>🚑 Urgent Care</option>
                        <option>💉 Vaccination</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Preferred Date:</label>
                    <input type="date" required>
                </div>
                <div class="form-group">
                    <label>Preferred Time:</label>
                    <input type="time" required>
                </div>
                <div class="form-group">
                    <label>Patient Name:</label>
                    <input type="text" required placeholder="Full name">
                </div>
                <div class="form-group">
                    <label>Phone Number:</label>
                    <input type="tel" required placeholder="+91 9876543210">
                </div>
                <div class="form-group">
                    <label>Reason for Visit:</label>
                    <textarea placeholder="Brief description of symptoms or reason for appointment" required></textarea>
                </div>
                <button type="submit" class="btn-primary">🏥 Confirm Appointment</button>
            </form>
        `
    };

    content.innerHTML = forms[category] || forms.cafe;
    modal.style.display = 'block';
};

window.submitBooking = async function(event, placeId, placeName, type) {
    event.preventDefault();
    
    try {
        if (typeof db !== 'undefined') {
            await db.collection('bookings').add({
                placeId: placeId,
                placeName: placeName,
                type: type,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                userLocation: { lat: currentLat, lon: currentLon },
                userId: userId
            });
        }

        const modal = document.getElementById('bookingModal');
        modal.querySelector('.modal-content').innerHTML = `
            <div style="padding: 60px; text-align: center;">
                <div style="font-size: 80px; margin-bottom: 20px;">✅</div>
                <h2 style="color: var(--text-primary); margin-bottom: 15px;">Booking Confirmed!</h2>
                <p style="color: var(--text-secondary); font-size: 1.1em;">Your booking at <strong>${placeName}</strong> has been confirmed.</p>
                <p style="color: var(--text-secondary); margin-top: 10px;">You'll receive a confirmation message shortly.</p>
                <button onclick="closeBookingModal()" class="btn-primary" style="margin-top: 30px;">Close</button>
            </div>
        `;
        
        setTimeout(() => {
            closeBookingModal();
        }, 3000);
    } catch (error) {
        alert('✅ Booking request received! (Demo mode)');
        closeBookingModal();
    }
};

window.closeBookingModal = function() {
    document.getElementById('bookingModal').style.display = 'none';
};

// Scroll to section
window.scrollToSection = function(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
};

// Modal close on outside click
window.onclick = function(event) {
    if (event.target == document.getElementById('bookingModal')) {
        closeBookingModal();
    }
    if (event.target == document.getElementById('shareModal')) {
        closeShareModal();
    }
};
