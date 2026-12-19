/**
 * @fileoverview Firebase client SDK initialization and Auth instance export.
 * Guards initialization with `getApps().length` so hot module reloads and repeated
 * imports reuse the existing default Firebase app instead of throwing.
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Public Firebase web app configuration for the ResidentOne project.
const firebaseConfig = {
  apiKey: "AIzaSyDp0QbP9CRlvQKQlJdB6YVrScXas3bijZU",
  authDomain: "residentone-7d9d3.firebaseapp.com",
  projectId: "residentone-7d9d3",
  storageBucket: "residentone-7d9d3.firebasestorage.app",
  messagingSenderId: "155799271603",
  appId: "1:155799271603:web:residentone"
};

// Reuse the initialized app if already created (e.g., during HMR).
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

/** Shared Firebase Auth instance consumed by phone/OTP and auth screens. */
export const auth = getAuth(app);
export default app;
