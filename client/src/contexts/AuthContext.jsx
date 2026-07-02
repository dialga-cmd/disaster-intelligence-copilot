import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { auth } from '../services/firebase'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../services/firebase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [userRole, setUserRole] = useState('citizen')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchUserRole = useCallback(async (uid) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', uid))
      if (userDoc.exists()) {
        return userDoc.data().role || 'citizen'
      }
      return 'citizen'
    } catch (err) {
      console.error('Error fetching user role:', err)
      return 'citizen'
    }
  }, [])

  useEffect(() => {
    const initAuth = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence)
      } catch (err) {
        console.warn('Auth persistence not available:', err)
      }

      const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
        if (currentUser) {
          setUser(currentUser)
          const role = await fetchUserRole(currentUser.uid)
          setUserRole(role)
        } else {
          setUser(null)
          setUserRole('citizen')
        }
        setLoading(false)
      })

      return unsubscribe
    }

    initAuth()
  }, [fetchUserRole])

  const login = async (email, password, role = 'citizen') => {
    setError(null)
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      const roleFromDb = await fetchUserRole(result.user.uid)
      setUserRole(roleFromDb)
      return result.user
    } catch (err) {
      if (err.code === 'auth/configuration-not-found') {
        setError('Firebase Auth is not enabled. Please enable Email/Password sign-in in your Firebase Console.')
        throw err
      }

      if (
        err.code === 'auth/user-not-found' || 
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/invalid-login-credentials'
      ) {
        try {
          const result = await createUserWithEmailAndPassword(auth, email, password)
          await setDoc(doc(db, 'users', result.user.uid), {
            email,
            role,
            createdAt: serverTimestamp(),
            displayName: email.split('@')[0],
          })
          setUserRole(role)
          return result.user
        } catch (createErr) {
          setError('Failed to create account. Please try again.')
          throw createErr
        }
      }
      
      setError(err.message || 'Invalid credentials. Please try again.')
      throw err
    }
  }

  const logout = async () => {
    try {
      await signOut(auth)
      setUser(null)
      setUserRole('citizen')
    } catch (err) {
      setError('Failed to sign out. Please try again.')
      throw err
    }
  }

  const isResponder = userRole === 'responder' || userRole === 'admin'
  const isAdmin = userRole === 'admin'

  const value = {
    user,
    userRole,
    loading,
    error,
    login,
    logout,
    setError,
    isResponder,
    isAdmin,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}