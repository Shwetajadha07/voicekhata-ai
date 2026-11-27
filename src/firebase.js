
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAuSJ-1w6rQxsNxbCgowyKBAsUS9fDcgnE",
  authDomain: "voicekhata-ai.firebaseapp.com",
  projectId: "voicekhata-ai",
  storageBucket: "voicekhata-ai.firebasestorage.app",
  messagingSenderId: "598840650893",
  appId: "1:598840650893:web:d427be94f8370ad25906c4",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
