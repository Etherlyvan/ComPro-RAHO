'use client';

export default function ArticleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div
        className="rounded-xl border border-amber-200 bg-white p-6 shadow-sm"
        role="alert"
      >
        <h1 className="text-xl font-semibold text-gray-900">
          Halaman artikel belum dapat dibuka
        </h1>
        <p className="mt-3 text-gray-600">
          Terjadi gangguan saat memuat editor. Coba lagi atau muat ulang halaman
          untuk mengambil file aplikasi terbaru.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-yellow-600 px-4 py-2 text-white"
          >
            Coba Lagi
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border px-4 py-2"
          >
            Muat Ulang Halaman
          </button>
          <a href="/admin/articles" className="rounded-lg border px-4 py-2">
            Kembali ke Daftar Artikel
          </a>
        </div>
      </div>
    </main>
  );
}
