import type { PropsWithChildren } from "react";
import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
import { requestHeaders } from "expo-server";

/**
 * Documento HTML raíz, renderizado en el servidor en cada petición.
 *
 * El servidor no inyecta sesión (el token vive en `localStorage`), solo el
 * modo ASO.app (`?app=1`) en la cabecera interna `x-rso-app`. El mismo valor
 * se deja en `window` para que la hidratación pinte lo mismo que el HTML.
 *
 * `headNodes` y `bodyNodes` son los recursos que inyecta el renderer de Expo
 * (CSS, scripts de hidratación y fuentes): sin ellos la página no hidrata.
 */
export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();

  let appMode = "";
  let sheetMode = "";

  try {
    appMode = requestHeaders().get("x-rso-app") ?? "";
    sheetMode = requestHeaders().get("x-rso-sheet") ?? "";
  } catch {
    // Fuera de una petición (herramientas de build) no hay scope de servidor:
    // se renderiza el documento normal.
  }

  const bootstrap = `window.__RSO_APP__=${JSON.stringify(appMode)};window.__RSO_SHEET__=${JSON.stringify(sheetMode)};`;

  return (
    <html lang="es" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
          name="viewport"
        />
        <title>ReciclASO POP · AEDM</title>
        <meta
          content="ReciclASO POP, el feed de reciclajes que la gente comparte."
          name="description"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `html,body{background:#fdfdfd;color:#040406}body{margin:0}`,
          }}
        />
        {sheetMode ? (
          // En modo hoja la altura la manda el contenido, no el viewport del
          // WebView: si #root hereda height:100%, al crecer el WebView la
          // página se estira otra vez y la hoja gana scroll infinito.
          <style
            dangerouslySetInnerHTML={{
              __html: `html,body,#root{height:auto!important;min-height:0!important}#root{display:block!important}body{overflow:hidden!important}`,
            }}
          />
        ) : null}
        <script dangerouslySetInnerHTML={{ __html: bootstrap }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
