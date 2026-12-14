import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

const firebaseConfig = {
  apiKey: "AIzaSyC2pj_AsW2bqqAArm-TEyN1BUhX20qaXug",
  authDomain: "card-4feeb.firebaseapp.com",
  projectId: "card-4feeb",
  storageBucket: "card-4feeb.firebasestorage.app",
  messagingSenderId: "38607150618",
  appId: "1:38607150618:web:4dc545222dc563bed63ba3"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
// kalau function lu di region lain: getFunctions(app, "asia-southeast2")
export const functions = getFunctions(app);
