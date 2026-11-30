import { requirePage } from "@/lib/admin/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { AnimationForm } from "@/components/admin/SettingsEditors";
import { parseSettings } from "@/lib/content/schema";

export const metadata = { title: "Animation Settings" };

export default async function AnimationAdmin() {
  const { db } = await requirePage("animation");
  const row = await db.animationSetting.findUnique({ where: { id: "global" } });
  const a = parseSettings({ animation: row?.value ?? {} }).animation;
  return (
    <>
      <PageHeader title="Animation Settings" description="Scrolling feel, cursor, preloader and storytelling lengths for desktop and mobile. Shaders and 3D internals are not editable here by design." />
      <Card>
        <AnimationForm initial={a as unknown as Record<string, unknown>} />
      </Card>
    </>
  );
}
