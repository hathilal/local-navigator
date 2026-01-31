// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyDfOuXsNbof8TJL6RxrV20RT84CT8cHYOY",
  authDomain: "location-messenger-mvp.firebasapp.com",
  projectId: "location-messenger-mvp",
  storageBucket: "location-messenger-mvp.firebasestorage.app",
  messagingSenderId: "602700221027",
  appId: "1:602700221027:web:bbdbdf13cf532ca4c58656"
};

// Initialize Firebase
try {
    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    console.log("✅ Firebase initialized successfully!");
    
    // Make db available globally
    window.db = db;
} catch (error) {
    console.log("⚠️ Firebase not available - running in demo mode");
    console.log("The app will work with sample data.");
}

// Google Maps API Key (optional - for future enhancements)
const GOOGLE_MAPS_API_KEY = "YOUR_GOOGLE_MAPS_API_KEY_HERE";

// Anthropic API - No key needed, handled by proxy
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
