import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'consent' });

// Strictly in-memory OAuth access token caching (never localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export const initGoogleAuth = (
  onAuthReady?: (user: User | null, hasToken: boolean) => void
) => {
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isSigningIn) {
      cachedAccessToken = null;
    }
    if (onAuthReady) {
      onAuthReady(user, Boolean(cachedAccessToken));
    }
  });
};

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
export const GCP_CREDENTIALS_URL = `https://console.cloud.google.com/apis/credentials?project=${firebaseConfig.projectId}`;

export class GoogleWorkspaceAuthError extends Error {
  code: string;
  blockedHost?: string;

  constructor(message: string, code: string, blockedHost?: string) {
    super(message);
    this.name = 'GoogleWorkspaceAuthError';
    this.code = code;
    this.blockedHost = blockedHost;
  }
}

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const match = msg.match(/auth\/[a-z-]+/i);
  return match ? match[0].toLowerCase() : 'auth/unknown';
}

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new GoogleWorkspaceAuthError(
        'Token di accesso Google Workspace non restituito dal login.',
        'auth/missing-access-token'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    if (err instanceof GoogleWorkspaceAuthError) throw err;
    const code = getFirebaseErrorCode(err);
    const host = typeof window !== 'undefined' ? window.location.hostname : '';

    if (code === 'auth/unauthorized-domain') {
      throw new GoogleWorkspaceAuthError(
        `Dominio non autorizzato (${host || 'sconosciuto'}). Aggiungilo nei Domini autorizzati di Firebase Authentication.`,
        code,
        host
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new GoogleWorkspaceAuthError(
        'Popup bloccato dal browser. Consenti i popup per questo sito e riprova.',
        code
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new GoogleWorkspaceAuthError(
        'Finestra di accesso Google chiusa prima del completamento.',
        code
      );
    }

    throw new GoogleWorkspaceAuthError(
      err instanceof Error ? err.message : 'Accesso Google non riuscito.',
      code
    );
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleWorkspace = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export const getCurrentFirebaseUser = (): User | null => auth.currentUser;
