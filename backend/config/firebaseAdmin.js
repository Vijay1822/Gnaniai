const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

let firebaseApp = null;

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    let serviceAccount;
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY.trim();
    if (raw.startsWith('{')) {
      serviceAccount = JSON.parse(raw);
    } else {
      const resolvedPath = path.resolve(process.cwd(), raw);
      if (fs.existsSync(resolvedPath)) {
        serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
      }
    }

    if (serviceAccount) {
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log('Firebase Admin SDK initialized successfully.');
    }
  } else if (process.env.FIREBASE_PROJECT_ID) {
    firebaseApp = admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
    console.log(`Firebase Admin initialized with project ID: ${process.env.FIREBASE_PROJECT_ID}`);
  }
} catch (err) {
  console.warn('Firebase Admin SDK initialization skipped:', err.message);
}

module.exports = firebaseApp ? admin : null;
