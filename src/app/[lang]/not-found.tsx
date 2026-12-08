import { EmptyScreen } from "@/components/ui/empty-screen";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { routes } from "@/lib/routes";

export default async function NotFound() {
  const [ctx, dict] = await Promise.all([getRequestContext(), getDictionary()]);
  return (
    <EmptyScreen
      code="404"
      title={dict.errors.notFoundTitle}
      body={dict.errors.notFoundBody}
      action={{ href: routes.home(ctx.base), label: dict.errors.backHome }}
    />
  );
}
