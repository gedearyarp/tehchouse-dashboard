/* eslint-disable @next/next/no-img-element */
export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <img src="/logo.svg" alt="TehcHouse" className="mx-auto h-8 w-auto" />
        <p className="mt-6 text-sm leading-relaxed text-ink-2">
          Workspace klien dibuka lewat link yang dikirim tim kami. Kalau link-nya hilang, hubungi{" "}
          <a href="mailto:team@tehchouse.com" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-orange">
            team@tehchouse.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
