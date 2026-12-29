// The only file that touches the Firebase SDK.
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updatePassword, sendPasswordResetEmail, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where, getDoc, getDocs, onSnapshot, serverTimestamp, writeBatch, runTransaction, FieldPath, deleteField, terminate, clearIndexedDbPersistence } from 'firebase/firestore'
import { firebaseConfig } from './firebaseConfig.js'
const app = initializeApp(firebaseConfig), auth = getAuth(app)
const db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
let maker
export const watchAuth = cb => onAuthStateChanged(auth, cb)
export const signIn = async (email, pass) => (await signInWithEmailAndPassword(auth, email, pass)).user
// Also removes the copy of school data kept on this device.
export async function logOut() { await signOut(auth); try { await terminate(db); await clearIndexedDbPersistence(db) } catch { /* another tab is open */ } location.reload() }
// A second app instance creates the account, so the admin stays signed in.
export async function createAccount(email, pass) { maker ||= getAuth(initializeApp(firebaseConfig, 'maker')); const u = (await createUserWithEmailAndPassword(maker, email, pass)).user.uid; await signOut(maker); return u }
export async function changePassword(old, next) { await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, old)); await updatePassword(auth.currentUser, next) }
export const now = serverTimestamp // the time of the server, not of the phone
export const ms = t => t?.toMillis?.() ?? null
export const resetMail = email => sendPasswordResetEmail(auth, email)
export async function read(path) { const s = await getDoc(doc(db, path)); return s.exists() ? s.data() : null }
export const readCol = async (path, wheres) => (await getDocs(query(collection(db, path), ...wheres.map(w => where(...w))))).docs.map(x => [x.id, x.data()])
export const watchDoc = (path, next, err) => onSnapshot(doc(db, path), s => next(s.exists() ? [[s.id, s.data()]] : []), err)
export const watchCol = (path, wheres, next, err) => onSnapshot(query(collection(db, path), ...wheres.map(w => where(...w))), s => next(s.docs.map(x => [x.id, x.data()])), err)
const apply = (t, o) => { const r = doc(db, o.path); if (o.op === 'put') t.set(r, o.data); else if (o.op === 'set') t.set(r, o.data, { merge: true }); else if (o.op === 'delete') t.delete(r); else { const a = o.fields.flatMap(([p, v]) => [new FieldPath(...p), v === undefined ? deleteField() : v]); t.update(r, ...a) } }
/** guard: {path, equals} makes the first part fail when another device changed that document first. */
export async function commit(ops, guard) {
  let rest = ops
  if (guard) { const first = ops.slice(0, 400); rest = ops.slice(400); await runTransaction(db, async t => { const s = await t.get(doc(db, guard.path)), v = s.exists() ? s.data() : {}; if (Object.keys(guard.equals).some(k => v[k] !== guard.equals[k])) throw new Error('Someone else saved an entry at the same moment. Please try again.'); first.forEach(o => apply(t, o)) }) }
  for (let i = 0; i < rest.length; i += 400) { const b = writeBatch(db); rest.slice(i, i + 400).forEach(o => apply(b, o)); await b.commit() }
}
