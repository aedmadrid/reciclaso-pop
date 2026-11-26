/**
 * Limpieza del almacenamiento de los webviews al cerrar sesión.
 *
 * `react-native-webview` no expone una API JavaScript para borrar las cookies
 * HttpOnly del almacén nativo. Por eso cada webview montado registra aquí un
 * limpiador que:
 *   1. borra las cookies visibles (`document.cookie`) de los dominios AEDM,
 *   2. vacía localStorage / sessionStorage,
 *   3. limpia la caché y el historial del WebView nativo.
 *
 * Las cookies HttpOnly no son accesibles desde JavaScript. Si una app concreta
 * necesita invalidarlas de forma garantizada, debe hacerlo el backend (por
 * ejemplo, con un endpoint de logout que caduque la cookie) o añadir un cookie
 * manager nativo y reconstruir; esta plantilla no incorpora módulos nativos
 * propios.
 */

export type WebViewClearer = () => void | Promise<void>;

const clearers = new Set<WebViewClearer>();

/** Registra el limpiador de un webview. Devuelve la función para desregistrarlo. */
export function registerWebViewClearer(clearer: WebViewClearer): () => void {
  clearers.add(clearer);
  return () => {
    clearers.delete(clearer);
  };
}

/** Ejecuta todos los limpiadores registrados. Nunca lanza. */
export async function clearWebViewCookies(): Promise<void> {
  await Promise.all(
    Array.from(clearers).map(async (clearer) => {
      try {
        await clearer();
      } catch {
        // Un webview puede haberse desmontado entre el logout y la limpieza.
      }
    }),
  );
}

/** Script que se inyecta en el webview para borrar cookies y almacenamiento. */
export const CLEAR_WEBVIEW_STORAGE_SCRIPT = `
(function () {
  try {
    var cookies = document.cookie ? document.cookie.split(';') : [];
    var names = {};
    for (var i = 0; i < cookies.length; i++) {
      var name = cookies[i].split('=')[0];
      if (name) names[name.trim()] = true;
    }
    // Nombres conocidos por si la cookie no es legible desde JS.
    names['vso_app'] = true;
    names['app_token'] = true;
    names['session'] = true;
    names['__session'] = true;

    var paths = ['/'];
    var domains = [
      '',
      '; domain=.aedm.org.es',
      '; domain=aedm.org.es',
      '; domain=.verificaso.aedm.org.es',
      '; domain=verificaso.aedm.org.es',
      '; domain=.votaso.aedm.org.es',
      '; domain=votaso.aedm.org.es'
    ];

    for (var cookieName in names) {
      if (!Object.prototype.hasOwnProperty.call(names, cookieName)) continue;
      for (var p = 0; p < paths.length; p++) {
        for (var d = 0; d < domains.length; d++) {
          document.cookie =
            cookieName + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=' +
            paths[p] + domains[d];
        }
      }
    }
  } catch (e) {}

  try { localStorage.clear(); } catch (e) {}
  try { sessionStorage.clear(); } catch (e) {}
  try {
    if (window.indexedDB && indexedDB.databases) {
      indexedDB.databases().then(function (dbs) {
        for (var i = 0; i < dbs.length; i++) {
          if (dbs[i] && dbs[i].name) indexedDB.deleteDatabase(dbs[i].name);
        }
      }).catch(function () {});
    }
  } catch (e) {}

  true;
})();
true;
`;
