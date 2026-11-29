import type { PropsWithChildren } from "react";
import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
import { requestHeaders } from "expo-server";

/**
 * Documento HTML raíz, renderizado en el servidor en cada petición.
 *
 * Aprovecha el scope de la petición de `expo-server` para leer las cabeceras
 * internas que Fastify añade con la sesión ya resuelta (`x-rso-session`) y el
 * modo ASO.app (`x-rso-app`). El mismo valor se deja en `window` para que la
 * hidratación del cliente pinte exactamente lo mismo que el HTML del servidor.
 *
 * `headNodes` y `bodyNodes` son los recursos que inyecta el renderer de Expo
 * (CSS, scripts de hidratación y fuentes): sin ellos la página no hidrata.
 */
export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();

  let session = "";
  let appMode = "";

  try {
    const headers = requestHeaders();
    session = headers.get("x-rso-session") ?? "";
    appMode = headers.get("x-rso-app") ?? "";
  } catch {
    // Fuera de una petición (por ejemplo, en herramientas de build) no hay
    // scope de servidor: se renderiza el documento anónimo.
  }

  const bootstrap = `window.__RSO_SESSION__=${JSON.stringify(
    session,
  )};window.__RSO_APP__=${JSON.stringify(appMode)};`;

  return (
    <html lang="es" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
          name="viewport"
        />
        <meta
          content="ReciclASO POP, el feed de materiales que la gente regala."
          name="description"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `html,body{background:#fdfdfd;color:#040406}body{margin:0}`,
          }}
        />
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
