import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <p className="font-mono-tabular text-sm font-semibold text-primary">
        404
      </p>
      <h1 className="mt-2 text-3xl font-bold text-foreground">
        الصفحة غير موجودة / Page Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        تأكد من صحة الرابط أو ارجع إلى الصفحة الرئيسية لعيادة الشفاء الذكية.
      </p>
      <Link href="/" className="mt-6">
        <Button className="rounded-xl px-6">العودة للرئيسية / Go Home</Button>
      </Link>
    </main>
  );
}
