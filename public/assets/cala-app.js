/* Lógica compartida de cuentas de Cala (Supabase Auth + base de datos).
   La clave publicable es pública por diseño: la seguridad real está en las
   políticas de la base (cada usuario solo puede leer y editar sus propios datos). */
(function () {
  var SUPABASE_URL = 'https://gqwmhywtmapyqwllsihr.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_HpC-5awYogRwtrAscGOG7A_wA1blBjp';
  var GOOGLE_HABILITADO = false; // se activa cuando configuremos "Ingresar con Google"
  var WHATSAPP = '5491171722509';

  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  var ERRORES = {
    invalid_credentials: 'El mail o la contraseña no coinciden. Revisalos y probá de nuevo.',
    email_not_confirmed: 'Todavía no confirmaste tu mail. Buscá el mail de Cala en tu bandeja (y en spam) y hacé clic en el link.',
    user_already_exists: 'Ya hay una cuenta con ese mail. Probá ingresar o recuperar tu contraseña.',
    email_exists: 'Ya hay una cuenta con ese mail. Probá ingresar o recuperar tu contraseña.',
    weak_password: 'La contraseña es muy débil. Usá al menos 8 caracteres, combinando letras y números.',
    same_password: 'La nueva contraseña tiene que ser distinta de la anterior.',
    over_email_send_rate_limit: 'Mandamos demasiados mails en poco tiempo. Esperá unos minutos y volvé a intentar.',
    over_request_rate_limit: 'Hiciste muchos intentos seguidos. Esperá un momento y volvé a probar.',
    email_address_invalid: 'Ese mail no parece válido. Revisalo.',
    validation_failed: 'Revisá los datos: hay algún campo incompleto o con formato incorrecto.',
    session_not_found: 'Tu sesión venció. Volvé a ingresar.',
    otp_expired: 'El link venció o ya se usó. Pedí uno nuevo.',
    signup_disabled: 'Por ahora no estamos aceptando registros nuevos.'
  };

  function traducirError(err) {
    if (!err) return '';
    if (err.code && ERRORES[err.code]) return ERRORES[err.code];
    var m = (err.message || '').toLowerCase();
    if (m.indexOf('invalid login') >= 0) return ERRORES.invalid_credentials;
    if (m.indexOf('not confirmed') >= 0) return ERRORES.email_not_confirmed;
    if (m.indexOf('already registered') >= 0) return ERRORES.user_already_exists;
    if (m.indexOf('rate limit') >= 0) return ERRORES.over_email_send_rate_limit;
    if (m.indexOf('password') >= 0 && m.indexOf('character') >= 0) return ERRORES.weak_password;
    if (m.indexOf('failed to fetch') >= 0 || m.indexOf('network') >= 0) return 'No pudimos conectarnos. Revisá tu conexión a internet y probá de nuevo.';
    return 'Algo salió mal. Probá de nuevo en unos minutos y, si sigue pasando, escribinos por WhatsApp.';
  }

  function mostrar(el, tipo, texto) {
    if (!el) return;
    el.className = 'msg ' + tipo;
    el.textContent = texto;
    el.classList.remove('hidden');
  }
  function ocultar(el) { if (el) el.classList.add('hidden'); }

  function ocupado(btn, si, textoOcupado) {
    if (!btn) return;
    if (si) { btn.dataset.txt = btn.textContent; btn.textContent = textoOcupado || 'Un momento…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.txt || btn.textContent; btn.disabled = false; }
  }

  function url(ruta) { return window.location.origin + ruta; }

  // Solo permitimos volver a rutas internas (evita redirecciones a otros sitios)
  function destinoSeguro(def) {
    var v = new URLSearchParams(window.location.search).get('volver');
    if (v && /^\/[a-z0-9\-\/]*$/i.test(v) && v.indexOf('//') < 0) return v;
    return def || '/mi-cala/';
  }

  async function sesion() {
    var r = await sb.auth.getSession();
    return r.data ? r.data.session : null;
  }

  // Para páginas privadas: si no hay sesión, manda a ingresar y vuelve después
  async function exigirSesion() {
    var s = await sesion();
    if (!s) {
      window.location.replace('/ingresar/?volver=' + encodeURIComponent(window.location.pathname));
      return null;
    }
    return s;
  }

  async function salir() {
    await sb.auth.signOut();
    window.location.href = '/';
  }

  // Números en formato argentino: 1.250.000
  function aNumero(txt) {
    if (txt === null || txt === undefined) return null;
    var limpio = String(txt).replace(/[^\d]/g, '');
    return limpio === '' ? null : Number(limpio);
  }
  function formatear(n) {
    if (n === null || n === undefined || n === '' || isNaN(n)) return '';
    return Math.round(Number(n)).toLocaleString('es-AR');
  }
  function pesos(n) { return '$ ' + formatear(n || 0); }
  function activarMontos(raiz) {
    (raiz || document).querySelectorAll('input[data-monto]').forEach(function (inp) {
      inp.setAttribute('inputmode', 'numeric');
      inp.setAttribute('autocomplete', 'off');
      inp.addEventListener('input', function () {
        var n = aNumero(inp.value);
        inp.value = n === null ? '' : formatear(n);
        inp.dispatchEvent(new CustomEvent('monto'));
      });
    });
  }

  function linkWhatsapp(texto) {
    return 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto);
  }

  async function ingresarConGoogle() {
    return sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: url(destinoSeguro()) } });
  }

  window.cala = {
    sb: sb, GOOGLE_HABILITADO: GOOGLE_HABILITADO, traducirError: traducirError,
    mostrar: mostrar, ocultar: ocultar, ocupado: ocupado, url: url, destinoSeguro: destinoSeguro,
    sesion: sesion, exigirSesion: exigirSesion, salir: salir,
    aNumero: aNumero, formatear: formatear, pesos: pesos, activarMontos: activarMontos,
    linkWhatsapp: linkWhatsapp, ingresarConGoogle: ingresarConGoogle
  };
})();
