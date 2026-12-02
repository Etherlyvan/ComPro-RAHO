'use client';
import { useLocalizedArticles } from '@/components/LanguageProvider';
import { LocalizedText, useLanguage } from '@/components/LanguageProvider';

import { useState } from 'react';
import Link from 'next/link';
import AuthImage from '@/components/Shared/AuthImage';
import { Article } from '@/types';
import { stripHtml } from '@/lib/sanitizeHtml';

interface KisahPasienSectionProps {
  articles: Article[];
}

export default function KisahPasienSection({
  articles,
}: KisahPasienSectionProps) {
  articles = useLocalizedArticles(articles);
  const { t: translateLabel, language } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const itemsPerPage = 2;

  // Helper function untuk mendapatkan excerpt singkat
  const getShortExcerpt = (article: Article): string => {
    // Jika ada excerpt dan tidak terlalu panjang, gunakan excerpt
    if (article.excerpt && article.excerpt.length <= 150) {
      return article.excerpt;
    }

    // Jika tidak ada excerpt atau terlalu panjang, ambil dari content
    const content = stripHtml(article.content);

    // Coba ambil kalimat pertama
    const firstSentence = content.split(/[.!?]/)[0];

    // Jika kalimat pertama terlalu panjang (>150 karakter), potong
    if (firstSentence.length > 150) {
      return firstSentence.substring(0, 147) + '...';
    }

    // Jika kalimat pertama terlalu pendek (<50 karakter), ambil 2 kalimat
    if (firstSentence.length < 50) {
      const sentences = content.split(/[.!?]/);
      const twoSentences = sentences.slice(0, 2).join('. ');

      if (twoSentences.length > 150) {
        return twoSentences.substring(0, 147) + '...';
      }

      return twoSentences + (sentences.length > 2 ? '...' : '.');
    }

    return firstSentence + '...';
  };

  const displayArticles = articles;
  const totalPages = Math.ceil(displayArticles.length / itemsPerPage);

  const nextSlide = () => {
    if (totalPages > 0) setCurrentIndex((prev) => (prev + 1) % totalPages);
  };

  const prevSlide = () => {
    if (totalPages > 0)
      setCurrentIndex((prev) => (prev - 1 + totalPages) % totalPages);
  };

  const currentArticles = displayArticles.slice(
    currentIndex * itemsPerPage,
    (currentIndex + 1) * itemsPerPage,
  );

  return (
    <section className="bg-gradient-to-br from-blue-50 via-white to-yellow-50 py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12 md:mb-16">
          <div className="inline-flex items-center gap-2 bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full text-sm font-medium mb-4">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z"
                clipRule="evenodd"
              />
            </svg>
            <LocalizedText value={'Testimoni Kesembuhan'} />
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            {language === 'en' ? (
              <>
                Patient <span className="text-yellow-600">Recovery</span>{' '}
                Stories
              </>
            ) : (
              <>
                <LocalizedText value={'Kisah-kisah '} />
                <span className="text-yellow-600">
                  <LocalizedText value={'Kesembuhan'} />
                </span>{' '}
                <LocalizedText value={' Pasien'} />
              </>
            )}
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            <LocalizedText
              value={
                'Dengarkan langsung dari pasien kami yang telah merasakan manfaat terapi seluler dan teknologi nano bubble'
              }
            />
          </p>
        </div>

        {displayArticles.length === 0 ? (
          <p className="text-center text-gray-600" role="status">
            <LocalizedText
              value={
                'Kisah pasien akan ditampilkan setelah artikel dipublikasikan.'
              }
            />
          </p>
        ) : (
          <>
            {/* Testimonials Carousel */}
            <div className="relative">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {currentArticles.map((article, index) => (
                  <Link
                    key={article.id}
                    href={`/artikel-kesehatan/${article.slug}`}
                    aria-label={`${translateLabel('Baca Kisah Lengkap')}: ${article.title}`}
                    className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-600 focus-visible:ring-offset-4"
                  >
                    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-lg transition-all duration-300 hover:shadow-xl group-hover:border-yellow-200">
                      {article.imageUrl && (
                        <div className="aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#f4efe4]">
                          <AuthImage
                            src={article.imageUrl}
                            alt={article.title}
                            className="h-full w-full object-cover object-top transition-transform duration-500 motion-safe:group-hover:scale-105"
                          />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-6 md:p-8">
                        {/* Quote Icon */}
                        <div className="flex justify-between items-start mb-6">
                          <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center group-hover:bg-yellow-200 transition-colors">
                            <svg
                              className="w-6 h-6 text-yellow-600"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h4v10h-10z" />
                            </svg>
                          </div>
                          <div className="flex gap-1">
                            {[...Array(5)].map((_, i) => (
                              <svg
                                key={i}
                                className="w-4 h-4 text-yellow-400 fill-current"
                                viewBox="0 0 20 20"
                              >
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                              </svg>
                            ))}
                          </div>
                        </div>

                        {/* Testimonial Content */}
                        <blockquote className="text-gray-700 text-base md:text-lg leading-relaxed mb-6 italic">
                          "<LocalizedText value={getShortExcerpt(article)} />"
                        </blockquote>

                        {/* Patient Info */}
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-lg">
                            <LocalizedText value={article.title.charAt(0)} />
                          </div>
                          <div>
                            <h4 className="font-bold text-gray-900 text-lg">
                              <LocalizedText value={article.title} />
                            </h4>
                            <p className="text-yellow-600 font-medium text-sm">
                              <LocalizedText
                                value={
                                  article.category === 'kisah-pasien'
                                    ? 'Pasien RAHO Club'
                                    : article.category
                                }
                              />
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="text-green-600 text-xs font-medium">
                                <LocalizedText value={'Verified Patient'} />
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Condition Badge */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-medium">
                            <svg
                              className="w-3 h-3"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                            <LocalizedText value={'Kondisi Teratasi'} />
                          </span>
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-700 group-hover:text-yellow-800">
                            <LocalizedText value={'Baca Kisah Lengkap'} />
                            <svg
                              aria-hidden="true"
                              className="h-4 w-4 transition-transform group-hover:translate-x-1"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M5 12h14m-6-6 6 6-6 6"
                              />
                            </svg>
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Navigation */}
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={prevSlide}
                  className="w-12 h-12 bg-white hover:bg-gray-50 border-2 border-gray-200 hover:border-yellow-300 rounded-full flex items-center justify-center transition-all duration-200 shadow-md hover:shadow-lg"
                  aria-label="Previous testimonials"
                >
                  <svg
                    className="w-5 h-5 text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>

                <div className="flex gap-2">
                  {Array.from({ length: totalPages }).map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentIndex(index)}
                      className={`w-3 h-3 rounded-full transition-all duration-200 ${
                        index === currentIndex
                          ? 'bg-yellow-600 w-8'
                          : 'bg-gray-300 hover:bg-gray-400'
                      }`}
                      aria-label={translateLabel(
                        `Go to testimonial ${index + 1}`,
                      )}
                    />
                  ))}
                </div>

                <button
                  onClick={nextSlide}
                  className="w-12 h-12 bg-yellow-600 hover:bg-yellow-700 text-white rounded-full flex items-center justify-center transition-all duration-200 shadow-md hover:shadow-lg"
                  aria-label="Next testimonials"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>

              {/* Call to Action */}
              <div className="text-center mt-12">
                <div className="bg-white rounded-2xl shadow-lg p-6 md:p-8 max-w-2xl mx-auto border border-gray-100">
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-3">
                    <LocalizedText
                      value={'Ingin Merasakan Kesembuhan Seperti Mereka?'}
                    />
                  </h3>
                  <p className="text-gray-600 mb-6">
                    <LocalizedText
                      value={
                        'Bergabunglah dengan ribuan pasien yang telah merasakan manfaat terapi seluler dan teknologi nano bubble'
                      }
                    />
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link
                      href="https://api.whatsapp.com/send?phone=6287766677055&text=Halo%2C%20saya%20mendapatkan%20informasi%20tentang%20Raho%20Premier%20dari%20website.%20Saya%20tertarik%20untuk%20mengetahui%20lebih%20lanjut%20mengenai%20layanan%20yang%20tersedia.%20Bisa%20dibantu%20penjelasannya%3F"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-yellow-600 hover:bg-yellow-700 text-white font-medium px-6 py-3 rounded-full transition-colors"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                      <LocalizedText value={'Konsultasi Gratis'} />
                    </Link>
                    <Link
                      href="/artikel-kesehatan?category=kisah-pasien"
                      className="inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-50 text-gray-700 font-medium px-6 py-3 rounded-full border-2 border-gray-200 hover:border-yellow-300 transition-colors"
                    >
                      <LocalizedText value={'Baca Kisah Lainnya'} />
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
