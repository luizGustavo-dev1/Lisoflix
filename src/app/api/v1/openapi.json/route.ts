import { buildOpenApiDocument } from "@/server/api/openapi";

/** OpenAPI 3.1 description of this API. Static: prerendered at build time. */
export async function GET() {
  return Response.json(buildOpenApiDocument(), {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
