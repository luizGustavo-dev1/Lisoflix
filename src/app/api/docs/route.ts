/**
 * Interactive API reference (Scalar), reading /api/v1/openapi.json.
 * Version pinned so the docs page cannot change under us.
 */
const SCALAR_VERSION = "1.87.1";

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Lisoflix API reference</title>
  </head>
  <body>
    <div id="app"></div>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@${SCALAR_VERSION}"></script>
    <script>
      Scalar.createApiReference("#app", {
        url: "/api/v1/openapi.json",
        darkMode: true,
        hideClientButton: false,
        metaData: { title: "Lisoflix API reference" },
      });
    </script>
  </body>
</html>`;

export async function GET() {
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
