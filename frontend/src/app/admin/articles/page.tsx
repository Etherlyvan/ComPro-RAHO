'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { translationComplete, hasText } from '@/lib/articleTranslation';
import { Article } from '@/types';
import {
  pendingTranslations,
  readTranslationDraft,
  removeTranslationDraft,
  writeTranslationDraft,
  runTranslationQueue,
  type TranslationDraft,
  type QueueProgress,
} from '@/lib/translationDrafts';
import AuthImage from '@/components/Shared/AuthImage';
import { useRequireAuth } from '@/hooks/useAuth';

export default function AdminArticles() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useRequireAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [translationFilter, setTranslationFilter] = useState('all');
  const [filter, setFilter] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, TranslationDraft>>({});
  const [translationBusy, setTranslationBusy] = useState(false);
  const [progress, setProgress] = useState<QueueProgress | null>(null);
  const [translationErrors, setTranslationErrors] = useState<
    { id: string; title: string; message: string }[]
  >([]);
  const [translationNotice, setTranslationNotice] = useState('');
  const [savingDrafts, setSavingDrafts] = useState(false);
  const translationController = useRef<AbortController | null>(null);
  useEffect(() => () => translationController.current?.abort(), []);

  const saveDraftsToArticles = async (targets: Article[]) => {
    if (translationController.current || targets.length === 0) return;
    const controller = new AbortController();
    translationController.current = controller;
    setTranslationBusy(true);
    setSavingDrafts(true);
    setTranslationErrors([]);
    setTranslationNotice('');
    try {
      const result = await runTranslationQueue(
        targets,
        async (article) => {
          const draft = drafts[article.id];
          if (!draft)
            throw new Error('Draf tidak tersedia. Muat ulang daftar artikel.');
          const response = await axios.patch<Article>(
            `${process.env.NEXT_PUBLIC_API_URL}/articles/${article.id}/translation`,
            {
              titleEn: draft.titleEn,
              contentEn: draft.contentEn,
              excerptEn: draft.excerptEn,
              sourceVersion: draft.sourceVersion,
            },
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
              },
              signal: controller.signal,
              timeout: 30000,
            },
          );
          removeTranslationDraft(article.id);
          setArticles((current) =>
            current.map((item) =>
              item.id === article.id ? response.data : item,
            ),
          );
          setDrafts((current) => {
            const next = { ...current };
            delete next[article.id];
            return next;
          });
        },
        setProgress,
        () => controller.signal.aborted,
        (article, error) => {
          const message = axios.isAxiosError(error)
            ? error.response?.data?.error ||
              'Terjemahan gagal disimpan. Silakan coba lagi.'
            : error instanceof Error
              ? error.message
              : 'Draf tidak tersedia.';
          setTranslationErrors((current) => [
            ...current,
            { id: article.id, title: article.title, message },
          ]);
          return (
            axios.isAxiosError(error) &&
            (!error.response || [401, 403].includes(error.response.status))
          );
        },
      );
      setTranslationNotice(
        result.succeeded === 0
          ? `Belum ada terjemahan yang tersimpan.${controller.signal.aborted ? ' Proses dihentikan.' : ' Periksa rincian error di bawah dan coba lagi.'}`
          : `${result.succeeded} terjemahan tersimpan ke artikel, ${result.failed} gagal.${controller.signal.aborted ? ' Proses dihentikan.' : ''} Artikel yang sudah dipublikasikan sekarang menampilkan hasil tersimpan saat EN dipilih.`,
      );
    } finally {
      translationController.current = null;
      setTranslationBusy(false);
      setSavingDrafts(false);
      // Reconcile any request that finished on the server while cancellation was in flight.
      await fetchArticles();
    }
  };

  const translateArticles = async (targets: Article[], openEditor = false) => {
    if (translationController.current || targets.length === 0) return;
    const controller = new AbortController();
    translationController.current = controller;
    setTranslationBusy(true);
    setTranslationErrors([]);
    setTranslationNotice('');
    try {
      const result = await runTranslationQueue(
        targets,
        async (article) => {
          const response = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/articles/translate`,
            {
              title: article.title,
              content: article.content,
              excerpt: article.excerpt || '',
            },
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem('adminToken')}`,
              },
              signal: controller.signal,
              timeout: 70000,
            },
          );
          if (controller.signal.aborted)
            throw new DOMException('Translation cancelled', 'AbortError');
          const draft = writeTranslationDraft(article, response.data);
          setDrafts((current) => ({ ...current, [article.id]: draft }));
        },
        setProgress,
        () => controller.signal.aborted,
        (article, error) => {
          const message = axios.isAxiosError(error)
            ? error.response?.data?.error ||
              'Layanan terjemahan tidak dapat dihubungi. Silakan coba lagi.'
            : error instanceof Error
              ? error.message
              : 'Terjemahan gagal dibuat.';
          setTranslationErrors((current) => [
            ...current,
            { id: article.id, title: article.title, message },
          ]);
          // Stop a batch on configuration, authentication, rate-limit or local storage failures.
          return (
            !axios.isAxiosError(error) ||
            !error.response ||
            [401, 403, 429, 503].includes(error.response.status)
          );
        },
      );
      if (controller.signal.aborted)
        setTranslationNotice(
          'Proses dihentikan. Draf yang selesai tetap tersedia untuk diperiksa.',
        );
      else {
        setTranslationNotice(
          result.succeeded === 0
            ? 'Belum ada draf yang berhasil dibuat. Periksa rincian error di bawah, lalu coba lagi setelah layanan terjemahan siap.'
            : `${result.succeeded} draf berhasil dibuat, ${result.failed} gagal. Periksa Draf untuk mengedit, atau klik Simpan Semua Draf ke Artikel agar versi EN tampil di website.`,
        );
        if (openEditor && result.succeeded === 1)
          router.push(
            `/admin/articles/edit/${targets[0].id}?translationDraft=1#translation`,
          );
      }
    } finally {
      translationController.current = null;
      setTranslationBusy(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      fetchArticles();
    }
  }, [isAuthenticated, authLoading]);

  const fetchArticles = async () => {
    try {
      const res = await axios.get<Article[]>(
        `${process.env.NEXT_PUBLIC_API_URL}/articles`,
      );
      setArticles(res.data);
      const storedDrafts: Record<string, TranslationDraft> = {};
      for (const article of res.data) {
        const draft = readTranslationDraft(article);
        if (draft) storedDrafts[article.id] = draft;
      }
      setDrafts(storedDrafts);
    } catch (error) {
      console.error('Error fetching articles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (translationBusy) return;
    if (!confirm('Apakah Anda yakin ingin menghapus artikel ini?')) return;

    try {
      await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/articles/${id}`);
      setArticles(articles.filter((a) => a.id !== id));
      removeTranslationDraft(id);
      setDrafts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      alert('Artikel berhasil dihapus');
    } catch (error) {
      console.error('Error deleting article:', error);
      alert('Gagal menghapus artikel');
    }
  };

  const filteredArticles = articles.filter(
    (a) =>
      (filter === 'all' || a.category === filter) &&
      (translationFilter === 'all' ||
        (translationFilter === 'draft'
          ? Boolean(drafts[a.id])
          : translationFilter === 'complete'
            ? translationComplete(a)
            : !translationComplete(a))),
  );

  const getCategoryLabel = (category: string) => {
    const labels: { [key: string]: string } = {
      penyakit: 'Kesehatan',
      'tindakan-medis': 'Teknologi',
      'kisah-pasien': 'Kisah Inspiratif',
    };
    return labels[category] || category;
  };

  const getCategoryColor = (category: string) => {
    const colors: { [key: string]: string } = {
      penyakit: 'bg-blue-100 text-blue-800',
      'tindakan-medis': 'bg-green-100 text-green-800',
      'kisah-pasien': 'bg-purple-100 text-purple-800',
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
  };

  // Show loading while checking authentication
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat artikel...</p>
        </div>
      </div>
    );
  }

  // Don't render if not authenticated (useRequireAuth will handle redirect)
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <Link
                href="/admin/dashboard"
                className="text-yellow-600 hover:text-yellow-700 text-sm mb-2 inline-block"
              >
                ← Kembali ke Dashboard
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">
                Kelola Artikel
              </h1>
            </div>
            <Link
              href="/admin/articles/create"
              className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              + Tambah Artikel
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <section
          className="mb-6 rounded-xl border border-yellow-200 bg-white p-5 shadow-sm"
          aria-label="Terjemahan artikel"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Translate Artikel ID → EN
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Buat draf untuk semua artikel yang belum lengkap, termasuk di
                kategori lain. Terjemahan yang sudah diisi tetap dipertahankan.
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Draf belum tampil di website. Periksa hasilnya, lalu klik Simpan
                Semua Draf ke Artikel agar versi EN tersedia. Anda tetap bisa
                mengedit terjemahan setelah disimpan.
              </p>
            </div>
            <button
              type="button"
              disabled={
                translationBusy ||
                pendingTranslations(articles, drafts).length === 0
              }
              onClick={() =>
                translateArticles(pendingTranslations(articles, drafts))
              }
              className="shrink-0 rounded-lg bg-yellow-600 px-4 py-3 font-medium text-white hover:bg-yellow-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {translationBusy
                ? savingDrafts
                  ? 'Menyimpan...'
                  : 'Menerjemahkan...'
                : `Translate Semua yang Belum Lengkap (${pendingTranslations(articles, drafts).length})`}
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={translationBusy || Object.keys(drafts).length === 0}
              onClick={() =>
                saveDraftsToArticles(
                  articles.filter((article) => Boolean(drafts[article.id])),
                )
              }
              className="rounded-lg bg-green-700 px-4 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingDrafts
                ? 'Menyimpan...'
                : `Simpan Semua Draf ke Artikel (${Object.keys(drafts).length})`}
            </button>
            <p className="text-sm text-gray-600">
              Menyimpan hanya kolom EN. Isi Indonesia dan status publikasi
              tetap.
            </p>
          </div>
          {progress && (
            <div className="mt-4" role="status" aria-live="polite">
              <p className="text-sm text-gray-700">
                {progress.completed}/{progress.total} diproses ·{' '}
                {progress.succeeded} berhasil · {progress.failed} gagal
              </p>
              <progress
                className="mt-2 h-2 w-full accent-yellow-600"
                max={Math.max(1, progress.total)}
                value={progress.completed}
              />
              {translationBusy && (
                <p className="mt-1 truncate text-sm text-gray-500">
                  {progress.currentTitle}
                </p>
              )}
            </div>
          )}
          {translationBusy && (
            <button
              type="button"
              onClick={() => translationController.current?.abort()}
              className="mt-3 rounded border border-gray-300 px-3 py-2 text-sm"
            >
              Hentikan Proses
            </button>
          )}
          {translationNotice && (
            <p className="mt-3 text-sm text-gray-700" role="status">
              {translationNotice}
            </p>
          )}
          {Object.keys(drafts).length > 0 && (
            <p className="mt-3 text-sm font-medium text-yellow-800">
              {Object.keys(drafts).length} draf siap diperiksa dan belum
              disimpan ke artikel.
            </p>
          )}
          {translationErrors.length > 0 && (
            <ul className="mt-3 space-y-2 text-sm text-red-700" role="alert">
              {translationErrors.map((error) => (
                <li key={error.id}>
                  <strong>{error.title}:</strong> {error.message}
                </li>
              ))}
            </ul>
          )}
        </section>
        {/* Filter */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Semua ({articles.length})
            </button>
            <button
              onClick={() => setFilter('penyakit')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'penyakit'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Kesehatan (
              {articles.filter((a) => a.category === 'penyakit').length})
            </button>
            <button
              onClick={() => setFilter('tindakan-medis')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'tindakan-medis'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Teknologi (
              {articles.filter((a) => a.category === 'tindakan-medis').length})
            </button>
            <button
              onClick={() => setFilter('kisah-pasien')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === 'kisah-pasien'
                  ? 'bg-yellow-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Kisah Inspiratif (
              {articles.filter((a) => a.category === 'kisah-pasien').length})
            </button>
          </div>
        </div>

        <label className="mb-6 block">
          Terjemahan Inggris
          <select
            className="ml-3 rounded border p-2"
            value={translationFilter}
            onChange={(e) => setTranslationFilter(e.target.value)}
          >
            <option value="all">Semua artikel</option>
            <option value="draft">
              Draf siap diperiksa ({Object.keys(drafts).length})
            </option>
            <option value="missing">
              Belum lengkap (
              {articles.filter((a) => !translationComplete(a)).length})
            </option>
            <option value="complete">
              Lengkap ({articles.filter(translationComplete).length})
            </option>
          </select>
        </label>
        {/* Articles Table */}
        {loading ? (
          <div className="text-center py-12">
            <div className="text-gray-600">Loading...</div>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <div className="text-4xl mb-4">📝</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Belum ada artikel
            </h3>
            <p className="text-gray-600 mb-4">
              Mulai dengan menambahkan artikel pertama Anda
            </p>
            <Link
              href="/admin/articles/create"
              className="inline-block bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
            >
              + Tambah Artikel
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Artikel
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Kategori
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tanggal
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredArticles.map((article) => (
                  <tr key={article.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        {article.imageUrl && (
                          <AuthImage
                            src={article.imageUrl}
                            alt={article.title}
                            className="w-12 h-12 rounded-lg object-cover mr-4"
                          />
                        )}
                        <div>
                          <div className="text-sm font-medium text-gray-900 line-clamp-1">
                            {article.title}
                          </div>
                          <div className="text-sm text-gray-500 line-clamp-1">
                            {article.excerpt}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getCategoryColor(article.category)}`}
                      >
                        {getCategoryLabel(article.category)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          article.published
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {article.published ? 'Published' : 'Draft'}
                      </span>
                      <p className="mt-2 text-xs text-gray-600">
                        {drafts[article.id]
                          ? 'Draf EN siap diperiksa'
                          : translationComplete(article)
                            ? 'EN lengkap'
                            : hasText(article.titleEn) ||
                                hasText(article.contentEn) ||
                                hasText(article.excerptEn)
                              ? 'EN sebagian'
                              : 'Belum ada EN'}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(article.createdAt).toLocaleDateString('id-ID')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Link
                        href={`/artikel-kesehatan/${article.slug}`}
                        target="_blank"
                        className="text-blue-600 hover:text-blue-900 mr-4"
                      >
                        Lihat
                      </Link>
                      <Link
                        href={`/admin/articles/edit/${article.id}${drafts[article.id] ? '?translationDraft=1' : ''}#translation`}
                        className="text-yellow-600 hover:text-yellow-900 mr-4"
                      >
                        {drafts[article.id]
                          ? 'Periksa Draf'
                          : 'Edit Artikel / Terjemahan'}
                      </Link>
                      {!translationComplete(article) && !drafts[article.id] && (
                        <button
                          type="button"
                          disabled={translationBusy}
                          onClick={() => translateArticles([article], true)}
                          className="mr-4 rounded-lg bg-yellow-50 px-3 py-2 text-yellow-800 hover:bg-yellow-100 disabled:opacity-50"
                        >
                          Translate ke EN
                        </button>
                      )}
                      <button
                        disabled={translationBusy}
                        onClick={() => handleDelete(article.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
