import { onAuthStateChanged, signInWithPopup, signOut, type User, type UserCredential } from 'firebase/auth'
import { auth, googleProvider, isAllowedAdminEmail } from '../lib/firebase'

let pendingSignIn: Promise<UserCredential> | null = null

export function watchAdminAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback)
}

export async function signInWithGoogle() {
  if (pendingSignIn) {
    return pendingSignIn
  }

  pendingSignIn = signInWithPopup(auth, googleProvider).finally(() => {
    pendingSignIn = null
  })

  return pendingSignIn
}

export async function signOutAdmin() {
  await signOut(auth)
}

export function canAccessAdmin(user: User | null) {
  return Boolean(user?.email && isAllowedAdminEmail(user.email))
}
