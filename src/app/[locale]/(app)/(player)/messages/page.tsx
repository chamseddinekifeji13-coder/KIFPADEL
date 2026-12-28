import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { requireUser } from "@/modules/auth/guards/require-user";
import { MessagingPanel } from "@/components/features/messaging/messaging-panel";

export default async function MessagesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await requireUser({ locale, redirectPath: "messages" });
  const labels = (await getDictionary(locale)).messaging;
  return <MessagingPanel locale={locale} userId={user.id} labels={labels} />;
}
