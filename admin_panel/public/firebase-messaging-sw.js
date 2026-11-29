importScripts("https://www.gstatic.com/firebasejs/10.9.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.9.0/firebase-messaging-compat.js");

const config = Object.fromEntries(new URLSearchParams(self.location.search));
firebase.initializeApp(config);
firebase.messaging();
