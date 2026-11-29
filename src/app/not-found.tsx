/* eslint-disable @next/next/no-img-element */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <img src="/logo.svg" alt="TehcHouse" className="mx-auto h-8 w-auto" />
        <p className="label-mono mt-8">[ 404 ]</p>
        <h1 className="mt-3 font-heading text-2xl font-bold">Workspace tidak ditemukan</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          Cek lagi link yang dikirim tim kami. Kalau masih tidak bisa dibuka, hubungi{" "}
          <a href="mailto:team@tehchouse.com" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-orange">
            team@tehchouse.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
