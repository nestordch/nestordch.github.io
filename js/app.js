/* ═══════════════════════════════════════════════════════════
   BOTIQUÍN EMOCIONAL
═══════════════════════════════════════════════════════════ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  query,
  orderBy,
  arrayUnion,
  serverTimestamp,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js";


// ─────────────────────────────────────────
// 1. CONFIGURACIÓN FIREBASE
// ─────────────────────────────────────────

const firebaseConfig = {
  apiKey: "AIzaSyCZjHhKypXJ7tgmLYZdDwTWKzdSOUQcGEk",
  authDomain: "botiquinemocional-226d0.firebaseapp.com",
  projectId: "botiquinemocional-226d0",
  storageBucket: "botiquinemocional-226d0.firebasestorage.app",
  messagingSenderId: "535592901893",
  appId: "1:535592901893:web:1362638b334f691421ab6c"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);


// ─────────────────────────────────────────
// 2. ESTADO GLOBAL
// ─────────────────────────────────────────

// Guarda las reacciones que YO di en esta sesión (por postId)
const misReacciones = {};


// ─────────────────────────────────────────
// 3. NAVEGACIÓN
// ─────────────────────────────────────────

function goTo(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-' + name);
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);
}

document.getElementById('btnLogin')   ?.addEventListener('click', () => goTo('login'));
document.getElementById('btnRegister')?.addEventListener('click', () => goTo('register'));
document.getElementById('btnGuest')   ?.addEventListener('click', () => enterForum('guest'));

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-to]');
  if (btn) goTo(btn.dataset.to);
});


// ─────────────────────────────────────────
// 4. VISIBILIDAD DE CONTRASEÑAS
// ─────────────────────────────────────────

document.querySelectorAll('.toggle-pass').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? '👁' : '🙈';
  });
});


// ─────────────────────────────────────────
// 5. UTILIDADES
// ─────────────────────────────────────────

function calcularEdad(fechaNacimiento) {
  const hoy = new Date();
  const nac = new Date(fechaNacimiento);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const mes = hoy.getMonth() - nac.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < nac.getDate())) edad--;
  return edad;
}

function mostrarError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}

function ocultarError(id) {
  document.getElementById(id)?.classList.add('hidden');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatFecha(timestamp) {
  if (!timestamp) return '';
  const d = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return d.toLocaleString('es-PE', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function setBtnLoading(btnId, loading, textoOriginal) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading ? 'Cargando...' : textoOriginal;
}


// ─────────────────────────────────────────
// 6. REGISTRO
// ─────────────────────────────────────────

document.getElementById('btnDoRegister')?.addEventListener('click', async () => {
  const apodo      = document.getElementById('reg-apodo').value.trim();
  const email      = document.getElementById('reg-email').value.trim().toLowerCase();
  const nacimiento = document.getElementById('reg-nacimiento').value;
  const pass       = document.getElementById('reg-pass').value;
  const pass2      = document.getElementById('reg-pass2').value;

  ocultarError('reg-error');

  // Validaciones
  if (!apodo || apodo.length < 2) return mostrarError('reg-error', 'El apodo debe tener al menos 2 caracteres.');
  if (!isValidEmail(email))       return mostrarError('reg-error', 'El correo no parece válido.');
  if (!nacimiento)                return mostrarError('reg-error', 'Por favor indica tu fecha de nacimiento.');

  const edad = calcularEdad(nacimiento);
  if (edad < 11) return mostrarError('reg-error', 'Debes tener al menos 11 años para usar esta plataforma.');
  if (edad > 17) return mostrarError('reg-error', 'Esta plataforma es para estudiantes de 11 a 17 años.');

  if (pass.length < 6) return mostrarError('reg-error', 'La contraseña debe tener al menos 6 caracteres.');
  if (pass !== pass2)  return mostrarError('reg-error', 'Las contraseñas no coinciden.');

  setBtnLoading('btnDoRegister', true, 'Crear mi cuenta');

  try {
    // Crear usuario en Firebase Authentication
    const cred = await createUserWithEmailAndPassword(auth, email, pass);

    // Guardar apodo en el perfil de Auth
    await updateProfile(cred.user, { displayName: apodo });

    // Guardar datos extra en Firestore (colección "usuarios")
    await setDoc(doc(db, 'usuarios', cred.user.uid), {
      apodo,
      email,
      nacimiento,
      creadoEn: serverTimestamp()
    });

    // Limpiar campos
    ['reg-apodo','reg-email','reg-nacimiento','reg-pass','reg-pass2']
      .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });

    enterForum('user');

  } catch (err) {
    const mensajes = {
      'auth/email-already-in-use': 'Este correo ya está registrado. ¿Quieres iniciar sesión?',
      'auth/invalid-email':        'El correo no es válido.',
      'auth/weak-password':        'La contraseña es demasiado débil.'
    };
    mostrarError('reg-error', mensajes[err.code] || 'Ocurrió un error. Inténtalo de nuevo.');
  } finally {
    setBtnLoading('btnDoRegister', false, 'Crear mi cuenta');
  }
});


// ─────────────────────────────────────────
// 7. INICIO DE SESIÓN
// ─────────────────────────────────────────

document.getElementById('btnDoLogin')?.addEventListener('click', async () => {
  const email = document.getElementById('log-email').value.trim().toLowerCase();
  const pass  = document.getElementById('log-pass').value;

  ocultarError('log-error');

  if (!email) return mostrarError('log-error', 'Por favor escribe tu correo.');
  if (!pass)  return mostrarError('log-error', 'Por favor escribe tu contraseña.');

  setBtnLoading('btnDoLogin', true, 'Ingresar');

  try {
    await signInWithEmailAndPassword(auth, email, pass);
    // onAuthStateChanged se encarga de entrar al foro
  } catch (err) {
    const mensajes = {
      'auth/user-not-found':   'No encontramos una cuenta con ese correo.',
      'auth/wrong-password':   'Contraseña incorrecta.',
      'auth/invalid-credential': 'Correo o contraseña incorrectos.',
      'auth/too-many-requests':'Demasiados intentos. Espera un momento.'
    };
    mostrarError('log-error', mensajes[err.code] || 'Error al iniciar sesión.');
  } finally {
    setBtnLoading('btnDoLogin', false, 'Ingresar');
  }
});


// ─────────────────────────────────────────
// 8. DETECTAR SESIÓN ACTIVA (Firebase Auth)
// ─────────────────────────────────────────

onAuthStateChanged(auth, user => {
  if (user) {
    // Si hay sesión activa y estamos en home/login/register → ir al foro
    const pantallaActual = document.querySelector('.screen.active')?.id;
    if (['screen-home','screen-login','screen-register'].includes(pantallaActual)) {
      enterForum('user');
    }
  }
});


// ─────────────────────────────────────────
// 9. LOGOUT
// ─────────────────────────────────────────

document.getElementById('btnForumLogout')?.addEventListener('click', async () => {
  await signOut(auth);
  goTo('home');
});


// ─────────────────────────────────────────
// 10. ENTRAR AL FORO
// ─────────────────────────────────────────

async function enterForum(rol) {
  const user = auth.currentUser;

  const guestBanner    = document.getElementById('guest-banner');
  const btnNewPostWrap = document.getElementById('btn-new-post-wrap');
  const userBadge      = document.getElementById('forum-user-badge');
  const btnLogout      = document.getElementById('btnForumLogout');

  if (rol === 'user' && user) {
    const apodo = user.displayName || 'Usuario';
    guestBanner   .classList.add('hidden');
    btnNewPostWrap.classList.remove('hidden');
    btnLogout     .classList.remove('hidden');
    userBadge.textContent = '👤 ' + apodo;
  } else {
    guestBanner   .classList.remove('hidden');
    btnNewPostWrap.classList.add('hidden');
    btnLogout     .classList.add('hidden');
    userBadge.textContent = 'Visitante';
  }

  goTo('forum');
  await cargarPublicaciones(rol);
}


// ─────────────────────────────────────────
// 11. CARGAR PUBLICACIONES DESDE FIRESTORE
// ─────────────────────────────────────────

async function cargarPublicaciones(rol) {
  const container = document.getElementById('forum-posts');
  if (!container) return;

  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⏳</div>
      <p>Cargando publicaciones...</p>
    </div>
  `;

  try {
    const q = query(collection(db, 'publicaciones'), orderBy('creadoEn', 'desc'));
    const snapshot = await getDocs(q);

    container.innerHTML = '';

    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">💬</div>
          <p>Todavía no hay publicaciones.<br>
          ${rol === 'user' ? '¡Sé el primero en compartir!' : 'Regístrate para ser el primero en compartir.'}
          </p>
        </div>
      `;
      return;
    }

    snapshot.forEach(docSnap => {
      const post = { id: docSnap.id, ...docSnap.data() };
      container.appendChild(crearTarjetaPost(post, rol));
    });

  } catch (err) {
    console.error('Error cargando publicaciones:', err);
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <p>No se pudieron cargar las publicaciones.<br>Revisa tu conexión.</p>
      </div>
    `;
  }
}


// ─────────────────────────────────────────
// 12. CREAR TARJETA DE PUBLICACIÓN
// ─────────────────────────────────────────

const REACTIONS = ['❤️','👍','💪','🫂','✨'];

function crearTarjetaPost(post, rol) {
  const isGuest = rol === 'guest';
  const card = document.createElement('div');
  card.className = 'post-card';
  card.dataset.id = post.id;

  const initials = (post.autor || '??').substring(0, 2).toUpperCase();
  const fecha = formatFecha(post.creadoEn);

  const reactionsHtml = REACTIONS.map(emoji => {
    const count = post.reacciones?.[emoji] || 0;
    const reacted = misReacciones[post.id]?.[emoji] ? 'reacted' : '';
    return `
      <button class="reaction-btn ${reacted}"
              data-emoji="${emoji}" data-postid="${post.id}"
              ${isGuest ? 'disabled title="Regístrate para reaccionar"' : ''}>
        ${emoji} <span class="r-count">${count}</span>
      </button>
    `;
  }).join('');

  const commentsHtml = (post.comentarios || []).map(c => `
    <div class="comment-item">
      <div class="comment-author">${escHtml(c.autor)}</div>
      <div class="comment-text">${escHtml(c.texto)}</div>
      <div class="comment-time">${c.fecha}</div>
    </div>
  `).join('');

  const n = (post.comentarios || []).length;
  const labelComentarios = n === 0 ? 'Comentar' : n === 1 ? '1 comentario' : `${n} comentarios`;

  card.innerHTML = `
    <div class="post-header">
      <div class="post-avatar">${initials}</div>
      <div class="post-meta">
        <div class="post-author">${escHtml(post.autor)}</div>
        <div class="post-date">${fecha}</div>
      </div>
    </div>
    <div class="post-body">${escHtml(post.contenido)}</div>
    <div class="post-reactions">${reactionsHtml}</div>
    <div class="comments-section">
      <button class="comments-toggle" id="ct-${post.id}">▶ ${labelComentarios}</button>
      <div class="comments-body" id="cb-${post.id}">
        <div class="comment-list" id="clist-${post.id}">${commentsHtml}</div>
        ${!isGuest ? `
          <div class="comment-input-row">
            <input class="comment-input" id="cin-${post.id}"
                   type="text" placeholder="Escribe un comentario..." maxlength="300">
            <button class="comment-send-btn" data-postid="${post.id}">Enviar</button>
          </div>
        ` : `
          <p style="font-size:0.8rem;color:var(--text-dim);padding:8px 0;">
            <button class="link-btn" data-to="register">Regístrate</button> para comentar.
          </p>
        `}
      </div>
    </div>
  `;

  // Abrir/cerrar comentarios
  card.querySelector(`#ct-${post.id}`)?.addEventListener('click', () => {
    card.querySelector(`#cb-${post.id}`).classList.toggle('open');
  });

  // Reacciones
  if (!isGuest) {
    card.querySelectorAll('.reaction-btn').forEach(btn => {
      btn.addEventListener('click', () => handleReaction(btn, post.id, btn.dataset.emoji));
    });
    // Enviar comentario
    card.querySelector('.comment-send-btn')?.addEventListener('click', () => enviarComentario(post.id, card));
    card.querySelector(`#cin-${post.id}`)?.addEventListener('keydown', e => {
      if (e.key === 'Enter') enviarComentario(post.id, card);
    });
  }

  return card;
}


// ─────────────────────────────────────────
// 13. REACCIONES
// ─────────────────────────────────────────

async function handleReaction(btn, postId, emoji) {
  if (!misReacciones[postId]) misReacciones[postId] = {};

  const yaReaccionó = misReacciones[postId][emoji];
  const countEl = btn.querySelector('.r-count');
  const actual = parseInt(countEl.textContent) || 0;
  const nuevo = Math.max(0, actual + (yaReaccionó ? -1 : 1));

  // Actualizar UI inmediatamente (optimista)
  countEl.textContent = nuevo;
  misReacciones[postId][emoji] = !yaReaccionó;
  btn.classList.toggle('reacted', !yaReaccionó);

  // Guardar en Firestore
  try {
    await updateDoc(doc(db, 'publicaciones', postId), {
      [`reacciones.${emoji}`]: nuevo
    });
  } catch (err) {
    console.error('Error al guardar reacción:', err);
    // Revertir si falla
    countEl.textContent = actual;
    misReacciones[postId][emoji] = yaReaccionó;
    btn.classList.toggle('reacted', yaReaccionó);
  }
}


// ─────────────────────────────────────────
// 14. COMENTARIOS
// ─────────────────────────────────────────

async function enviarComentario(postId, card) {
  const input = card.querySelector(`#cin-${postId}`);
  const texto = input?.value.trim();
  if (!texto) return;

  const user = auth.currentUser;
  const autor = user?.displayName || 'Anónimo';
  const fecha = new Date().toLocaleString('es-PE', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
  });

  const comentario = { autor, texto, fecha };
  input.value = '';

  // Agregar al DOM inmediatamente
  const list = card.querySelector(`#clist-${postId}`);
  if (list) {
    const item = document.createElement('div');
    item.className = 'comment-item';
    item.innerHTML = `
      <div class="comment-author">${escHtml(autor)}</div>
      <div class="comment-text">${escHtml(texto)}</div>
      <div class="comment-time">${fecha}</div>
    `;
    list.appendChild(item);
  }

  // Actualizar contador
  const toggle = card.querySelector(`#ct-${postId}`);
  if (toggle) {
    const items = list?.querySelectorAll('.comment-item').length || 1;
    toggle.innerHTML = `▶ ${items === 1 ? '1 comentario' : items + ' comentarios'}`;
  }

  // Guardar en Firestore
  try {
    await updateDoc(doc(db, 'publicaciones', postId), {
      comentarios: arrayUnion(comentario)
    });
  } catch (err) {
    console.error('Error al guardar comentario:', err);
  }
}


// ─────────────────────────────────────────
// 15. NUEVA PUBLICACIÓN
// ─────────────────────────────────────────

document.getElementById('btnNewPost')?.addEventListener('click', mostrarModalPublicacion);

function mostrarModalPublicacion() {
  const overlay = document.createElement('div');
  overlay.id = 'modal-overlay';
  overlay.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,0.7);
    z-index:200;display:flex;align-items:center;justify-content:center;
    padding:20px;backdrop-filter:blur(4px);animation:screenIn .2s ease;
  `;

  overlay.innerHTML = `
    <div style="background:#0d0d24;border:1px solid rgba(109,149,255,0.2);
      border-radius:14px;max-width:520px;width:100%;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0f0f35,#141440);
        border-bottom:1px solid rgba(255,255,255,0.07);padding:24px 28px 20px;">
        <h2 style="font-family:'Playfair Display',serif;font-size:1.5rem;font-weight:500;color:#fff;">
          Compartir experiencia
        </h2>
        <p style="font-size:0.85rem;color:#8888aa;margin-top:6px;">
          Se publicará con tu apodo de forma anónima.
        </p>
      </div>
      <div style="padding:24px 28px;display:flex;flex-direction:column;gap:16px;">
        <textarea id="new-post-text"
          style="background:rgba(255,255,255,0.04);border:1.5px solid rgba(255,255,255,0.07);
                 border-radius:8px;padding:12px 14px;font-family:'DM Sans',sans-serif;
                 font-size:0.95rem;color:#fff;outline:none;resize:vertical;
                 min-height:120px;width:100%;transition:border-color .2s;"
          placeholder="¿Qué quieres compartir? Puedes escribir sobre cómo te sientes, algo que viviste, o pedir consejo..."
          maxlength="600"
          onfocus="this.style.borderColor='#6D95FF'"
          onblur="this.style.borderColor='rgba(255,255,255,0.07)'"></textarea>
        <div id="new-post-error" style="display:none;background:rgba(255,107,107,0.1);
          border:1px solid rgba(255,107,107,0.3);border-radius:8px;padding:10px 14px;
          font-size:0.875rem;color:#ff6b6b;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="modal-cancel" class="btn btn-outline">Cancelar</button>
          <button id="modal-publish" class="btn btn-primary">Publicar</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrarModal(); });
  document.getElementById('modal-cancel')?.addEventListener('click', cerrarModal);

  document.getElementById('modal-publish')?.addEventListener('click', async () => {
    const texto = document.getElementById('new-post-text')?.value.trim();
    const errorEl = document.getElementById('new-post-error');

    if (!texto || texto.length < 10) {
      errorEl.textContent = 'Escribe al menos 10 caracteres.';
      errorEl.style.display = 'block';
      return;
    }

    const user = auth.currentUser;
    if (!user) { cerrarModal(); goTo('home'); return; }

    const btn = document.getElementById('modal-publish');
    btn.disabled = true;
    btn.textContent = 'Publicando...';

    try {
      await addDoc(collection(db, 'publicaciones'), {
        autor:      user.displayName || 'Anónimo',
        autorId:    user.uid,
        contenido:  texto,
        creadoEn:   serverTimestamp(),
        reacciones: {},
        comentarios:[]
      });

      cerrarModal();
      await cargarPublicaciones('user');

    } catch (err) {
      console.error('Error al publicar:', err);
      errorEl.textContent = 'Error al publicar. Inténtalo de nuevo.';
      errorEl.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Publicar';
    }
  });
}

function cerrarModal() {
  document.getElementById('modal-overlay')?.remove();
}