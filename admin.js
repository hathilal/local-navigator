// Create animated particles
function createParticles() {
    const particles = document.getElementById('particles');
    for (let i = 0; i < 30; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 15 + 's';
        particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
        particles.appendChild(particle);
    }
}
createParticles();

// Theme Management
const THEME_KEY = 'local_navigator_theme';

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

loadTheme();

const campaignForm = document.getElementById('campaignForm');
const editForm = document.getElementById('editForm');
const campaignsList = document.getElementById('campaignsList');
const editModal = document.getElementById('editModal');

let currentFilter = 'all';
let allCampaigns = [];
let liveMap;
let liveMarkers = [];

// Initialize Live Map
function initLiveMap() {
    liveMap = L.map('liveMap').setView([28.6139, 77.2090], 4);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '© CartoDB © OpenStreetMap',
        maxZoom: 19
    }).addTo(liveMap);
}
initLiveMap();

// Track live users
function trackLiveUsers() {
    if (typeof db === 'undefined') {
        document.getElementById('liveUsers').textContent = '0';
        return;
    }

    db.collection('user_sessions')
        .where('active', '==', true)
        .orderBy('lastSeen', 'desc')
        .limit(50)
        .onSnapshot((snapshot) => {
            const liveUsersList = document.getElementById('liveUsersList');
            liveUsersList.innerHTML = '';
            
            liveMarkers.forEach(m => liveMap.removeLayer(m));
            liveMarkers = [];

            let count = 0;
            snapshot.forEach((doc) => {
                const data = doc.data();
                count++;

                const userEl = document.createElement('div');
                userEl.className = 'live-user-item';
                const initials = data.userId ? data.userId.substring(0, 2).toUpperCase() : 'U' + count;
                userEl.innerHTML = `
                    <div class="user-avatar">${initials}</div>
                    <div class="user-info">
                        <div class="user-name">User ${data.userId || count}</div>
                        <div class="user-location">📍 ${data.latitude?.toFixed(4)}, ${data.longitude?.toFixed(4)}</div>
                    </div>
                    <div class="user-time">${timeAgo(data.lastSeen?.toDate())}</div>
                `;
                liveUsersList.appendChild(userEl);

                if (data.latitude && data.longitude) {
                    const marker = L.circleMarker([data.latitude, data.longitude], {
                        radius: 8,
                        fillColor: "#00f2fe",
                        color: "#ffffff",
                        weight: 2,
                        opacity: 1,
                        fillOpacity: 0.8
                    }).addTo(liveMap);

                    marker.bindPopup(`
                        <div style="padding: 8px;">
                            <strong>User ${initials}</strong><br>
                            <small>${timeAgo(data.lastSeen?.toDate())}</small>
                        </div>
                    `);

                    liveMarkers.push(marker);
                }
            });

            document.getElementById('liveUsers').textContent = count;
        }, (error) => {
            console.log('Live tracking unavailable');
        });
}

function timeAgo(date) {
    if (!date) return 'Just now';
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

trackLiveUsers();

// Load user shopping history
function loadUserHistory() {
    if (typeof db === 'undefined') {
        document.getElementById('totalBookings').textContent = '0';
        return;
    }

    db.collection('bookings')
        .orderBy('timestamp', 'desc')
        .limit(20)
        .onSnapshot((snapshot) => {
            const historyDiv = document.getElementById('userHistory');
            historyDiv.innerHTML = '';

            document.getElementById('totalBookings').textContent = snapshot.size;

            snapshot.forEach((doc) => {
                const data = doc.data();
                const historyEl = document.createElement('div');
                historyEl.className = 'history-item';
                historyEl.innerHTML = `
                    <div class="history-header">
                        <div class="history-place">📍 ${data.placeName || 'Unknown Place'}</div>
                        <div class="history-date">${data.timestamp ? new Date(data.timestamp.toDate()).toLocaleString() : 'Recently'}</div>
                    </div>
                    <div class="history-details">
                        <strong>Type:</strong> ${data.type || 'General'}<br>
                        <strong>Location:</strong> ${data.userLocation?.lat?.toFixed(4)}, ${data.userLocation?.lon?.toFixed(4)}
                        <span class="history-type">${data.type}</span>
                    </div>
                `;
                historyDiv.appendChild(historyEl);
            });
        }, (error) => {
            console.log('Booking history unavailable');
        });
}
loadUserHistory();

// Create new place
campaignForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const campaign = {
        name: document.getElementById('campaignName').value,
        category: document.getElementById('category').value,
        message: document.getElementById('message').value,
        latitude: parseFloat(document.getElementById('latitude').value),
        longitude: parseFloat(document.getElementById('longitude').value),
        address: document.getElementById('address').value || '',
        website: document.getElementById('website').value || '',
        phone: document.getElementById('phone').value || '',
        radius: parseInt(document.getElementById('radius').value),
        bookingEnabled: document.getElementById('bookingEnabled').value === 'true',
        active: document.getElementById('status').value === 'true',
        createdAt: typeof firebase !== 'undefined' ? firebase.firestore.FieldValue.serverTimestamp() : new Date(),
        updatedAt: typeof firebase !== 'undefined' ? firebase.firestore.FieldValue.serverTimestamp() : new Date()
    };

    try {
        if (typeof db !== 'undefined') {
            await db.collection('campaigns').add(campaign);
            alert('✅ Place created successfully!');
        } else {
            alert('✅ Place created! (Demo mode - changes not saved)');
        }
        campaignForm.reset();
        document.getElementById('status').value = 'true';
        document.getElementById('bookingEnabled').value = 'true';
        document.getElementById('radius').value = '5000';
    } catch (error) {
        alert('❌ Error: ' + error.message);
    }
});

// Real-time places list
if (typeof db !== 'undefined') {
    db.collection('campaigns')
        .orderBy('createdAt', 'desc')
        .onSnapshot((snapshot) => {
            allCampaigns = [];
            
            snapshot.forEach((doc) => {
                allCampaigns.push({
                    id: doc.id,
                    ...doc.data()
                });
            });

            updateCounts();
            displayCampaigns();
        }, (error) => {
            console.log('Firebase unavailable');
            allCampaigns = [];
            updateCounts();
            displayCampaigns();
        });
} else {
    allCampaigns = [];
    updateCounts();
    displayCampaigns();
}

function updateCounts() {
    const activeCount = allCampaigns.filter(c => c.active).length;
    const inactiveCount = allCampaigns.filter(c => !c.active).length;
    
    document.getElementById('count-all').textContent = allCampaigns.length;
    document.getElementById('count-active').textContent = activeCount;
    document.getElementById('count-inactive').textContent = inactiveCount;
    document.getElementById('activePlaces').textContent = activeCount;
}

function displayCampaigns() {
    campaignsList.innerHTML = '';
    
    let filteredCampaigns = allCampaigns;
    if (currentFilter === 'active') {
        filteredCampaigns = allCampaigns.filter(c => c.active);
    } else if (currentFilter === 'inactive') {
        filteredCampaigns = allCampaigns.filter(c => !c.active);
    }

    if (filteredCampaigns.length === 0) {
        campaignsList.innerHTML = '<p class="empty">No places found. Create your first place above!</p>';
        return;
    }

    filteredCampaigns.forEach((campaign) => {
        const statusBadge = campaign.active 
            ? '<span class="badge badge-active">🟢 Active</span>' 
            : '<span class="badge badge-inactive">🔴 Inactive</span>';

        const categoryEmoji = {
            'cafe': '☕', 'restaurant': '🍽️', 'mall': '🛍️',
            'theater': '🎬', 'hospital': '🏥', 'salon': '💇',
            'gym': '💪', 'other': '📍'
        };

        const createdDate = campaign.createdAt 
            ? (campaign.createdAt.toDate ? new Date(campaign.createdAt.toDate()).toLocaleString() : 'Recently')
            : 'Just now';

        const campaignEl = document.createElement('div');
        campaignEl.className = 'campaign-item';
        campaignEl.innerHTML = `
            <div class="campaign-info">
                <div class="campaign-header">
                    <strong>${categoryEmoji[campaign.category] || '📍'} ${campaign.name || 'Untitled Place'}</strong>
                    ${statusBadge}
                    ${campaign.bookingEnabled ? '<span class="badge badge-booking">📅 Booking</span>' : ''}
                </div>
                <p class="campaign-message">${campaign.message}</p>
                <div class="campaign-details">
                    <small>📍 ${campaign.latitude.toFixed(4)}, ${campaign.longitude.toFixed(4)}</small>
                    ${campaign.address ? `<small>🏠 ${campaign.address}</small>` : ''}
                    ${campaign.phone ? `<small>📞 ${campaign.phone}</small>` : ''}
                    <small>📏 ${campaign.radius}m radius</small>
                    <small>🕒 ${createdDate}</small>
                </div>
            </div>
            <div class="campaign-actions">
                <button onclick="editCampaign('${campaign.id}')" class="btn-secondary btn-small">✏️ Edit</button>
                <button onclick="toggleStatus('${campaign.id}', ${!campaign.active})" class="btn-warning btn-small">
                    ${campaign.active ? '⏸️ Pause' : '▶️ Activate'}
                </button>
                <button onclick="deleteCampaign('${campaign.id}', '${campaign.name}')" class="btn-danger btn-small">🗑️ Delete</button>
            </div>
        `;
        campaignsList.appendChild(campaignEl);
    });
}

window.filterCampaigns = function(filter) {
    currentFilter = filter;
    document.querySelectorAll('.btn-filter').forEach(btn => btn.classList.remove('active'));
    document.getElementById('filter-' + filter).classList.add('active');
    displayCampaigns();
};

window.editCampaign = function(id) {
    const campaign = allCampaigns.find(c => c.id === id);
    if (!campaign) return;

    document.getElementById('editId').value = id;
    document.getElementById('editCampaignName').value = campaign.name || '';
    document.getElementById('editCategory').value = campaign.category || 'other';
    document.getElementById('editMessage').value = campaign.message;
    document.getElementById('editLatitude').value = campaign.latitude;
    document.getElementById('editLongitude').value = campaign.longitude;
    document.getElementById('editAddress').value = campaign.address || '';
    document.getElementById('editWebsite').value = campaign.website || '';
    document.getElementById('editPhone').value = campaign.phone || '';
    document.getElementById('editRadius').value = campaign.radius;
    document.getElementById('editBookingEnabled').value = campaign.bookingEnabled ? 'true' : 'false';
    document.getElementById('editStatus').value = campaign.active.toString();

    editModal.style.display = 'block';
};

editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('editId').value;
    const updates = {
        name: document.getElementById('editCampaignName').value,
        category: document.getElementById('editCategory').value,
        message: document.getElementById('editMessage').value,
        latitude: parseFloat(document.getElementById('editLatitude').value),
        longitude: parseFloat(document.getElementById('editLongitude').value),
        address: document.getElementById('editAddress').value || '',
        website: document.getElementById('editWebsite').value || '',
        phone: document.getElementById('editPhone').value || '',
        radius: parseInt(document.getElementById('editRadius').value),
        bookingEnabled: document.getElementById('editBookingEnabled').value === 'true',
        active: document.getElementById('editStatus').value === 'true',
        updatedAt: typeof firebase !== 'undefined' ? firebase.firestore.FieldValue.serverTimestamp() : new Date()
    };

    try {
        if (typeof db !== 'undefined') {
            await db.collection('campaigns').doc(id).update(updates);
            alert('✅ Place updated successfully!');
        } else {
            alert('✅ Changes saved! (Demo mode)');
        }
        closeModal();
    } catch (error) {
        alert('❌ Error: ' + error.message);
    }
});

window.toggleStatus = async function(id, newStatus) {
    try {
        if (typeof db !== 'undefined') {
            await db.collection('campaigns').doc(id).update({
                active: newStatus,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            alert('Status toggled! (Demo mode)');
        }
    } catch (error) {
        alert('❌ Error: ' + error.message);
    }
};

window.deleteCampaign = async function(id, name) {
    if (confirm(`Delete place "${name}"?\n\nThis cannot be undone.`)) {
        try {
            if (typeof db !== 'undefined') {
                await db.collection('campaigns').doc(id).delete();
                alert('✅ Place deleted successfully!');
            } else {
                alert('Place deleted! (Demo mode)');
            }
        } catch (error) {
            alert('❌ Error: ' + error.message);
        }
    }
};

window.clearForm = function() {
    campaignForm.reset();
    document.getElementById('status').value = 'true';
    document.getElementById('bookingEnabled').value = 'true';
    document.getElementById('radius').value = '5000';
};

window.closeModal = function() {
    editModal.style.display = 'none';
};

window.onclick = function(event) {
    if (event.target == editModal) {
        closeModal();
    }
};

// Search user history
document.getElementById('userSearch').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const items = document.querySelectorAll('.history-item');
    items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(searchTerm) ? 'block' : 'none';
    });
});

// Export all data
window.exportAllData = function() {
    let exportText = '🚀 LOCAL NAVIGATOR - ADMIN DATA EXPORT\n';
    exportText += `📅 Export Date: ${new Date().toLocaleString()}\n`;
    exportText += `📊 Total Places: ${allCampaigns.length}\n`;
    exportText += `🟢 Active Places: ${allCampaigns.filter(c => c.active).length}\n`;
    exportText += `🔴 Inactive Places: ${allCampaigns.filter(c => !c.active).length}\n\n`;
    exportText += '='.repeat(70) + '\n\n';
    
    allCampaigns.forEach((place, i) => {
        exportText += `${i+1}. ${place.name}\n`;
        exportText += `   ID: ${place.id}\n`;
        exportText += `   Category: ${place.category}\n`;
        exportText += `   Status: ${place.active ? 'Active' : 'Inactive'}\n`;
        exportText += `   Booking: ${place.bookingEnabled ? 'Enabled' : 'Disabled'}\n`;
        exportText += `   Description: ${place.message}\n`;
        exportText += `   Location: ${place.latitude}, ${place.longitude}\n`;
        exportText += `   Radius: ${place.radius}m\n`;
        if (place.address) exportText += `   Address: ${place.address}\n`;
        if (place.phone) exportText += `   Phone: ${place.phone}\n`;
        if (place.website) exportText += `   Website: ${place.website}\n`;
        exportText += `   Created: ${place.createdAt ? (place.createdAt.toDate ? new Date(place.createdAt.toDate()).toLocaleString() : 'N/A') : 'Just now'}\n`;
        exportText += '\n';
    });
    
    // Download as file
    const blob = new Blob([exportText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `local-navigator-data-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    alert('✅ Data exported successfully!');
};

// Scroll to section
window.scrollToSection = function(sectionId) {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
};

// Show instructions
window.showInstructions = function() {
    alert(`📖 ADMIN DASHBOARD INSTRUCTIONS

🎯 Quick Start:
1. Create places using the form
2. Manage existing places below
3. Monitor live users and bookings
4. Export data for backup

💡 Tips:
• Use descriptive names for places
• Set appropriate visibility radius
• Enable booking for service businesses
• Monitor user activity in real-time
• Export data regularly for backup

🔗 Share the user interface at:
index.html - for friends to discover places

Need help? Check firebase-config.js for setup!`);
};

// Simulate some demo user sessions if Firebase is unavailable
if (typeof db === 'undefined') {
    setTimeout(() => {
        document.getElementById('totalUsers').textContent = '4';
        document.getElementById('liveUsers').textContent = '2';
        
        const demoUsersHTML = `
            <div class="live-user-item">
                <div class="user-avatar">U1</div>
                <div class="user-info">
                    <div class="user-name">Demo User 1</div>
                    <div class="user-location">📍 28.6139, 77.2090</div>
                </div>
                <div class="user-time">Just now</div>
            </div>
            <div class="live-user-item">
                <div class="user-avatar">U2</div>
                <div class="user-info">
                    <div class="user-name">Demo User 2</div>
                    <div class="user-location">📍 19.0760, 72.8777</div>
                </div>
                <div class="user-time">5m ago</div>
            </div>
        `;
        document.getElementById('liveUsersList').innerHTML = demoUsersHTML;
    }, 1000);
}
