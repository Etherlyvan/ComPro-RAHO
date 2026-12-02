'use client';

import { Component, useMemo, useRef, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import 'react-quill-new/dist/quill.snow.css';

const ReactQuill = dynamic(() => import('react-quill-new'), {
  ssr: false,
  loading: () => (
    <p className="p-4 text-sm text-gray-500" role="status">
      Memuat editor...
    </p>
  ),
});

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

type EditorBoundaryProps = RichTextEditorProps & { children: ReactNode };

export class EditorBoundary extends Component<
  EditorBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('Rich text editor failed to load or render:', error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="space-y-3 p-4">
        <p role="alert" className="text-sm text-amber-800">
          Editor format belum dapat dimuat. Isi artikel tetap tersedia di mode
          HTML di bawah dan dapat diedit serta disimpan.
        </p>
        <textarea
          aria-label={this.props.placeholder || 'Konten artikel HTML'}
          rows={12}
          value={this.props.value}
          onChange={(event) => this.props.onChange(event.target.value)}
          className="w-full rounded-lg border border-gray-300 p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-yellow-600"
        />
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          Coba Muat Editor Lagi
        </button>
      </div>
    );
  }
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder,
}: RichTextEditorProps) {
  const modules = useRef({
    toolbar: [
      [{ header: [2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ list: 'ordered' }, { list: 'bullet' }],
      ['blockquote', 'link'],
      [{ align: [] }],
      ['clean'],
    ],
  }).current;
  // In Quill 2, bullet is a value of the list format, not a separate format.
  const formats = useMemo(
    () => [
      'header',
      'bold',
      'italic',
      'underline',
      'strike',
      'list',
      'blockquote',
      'link',
      'align',
    ],
    [],
  );
  const safeValue = typeof value === 'string' ? value : '';
  return (
    <div className="rich-text-editor bg-white rounded-lg border border-gray-300 focus-within:ring-2 focus-within:ring-yellow-600 focus-within:border-transparent">
      <EditorBoundary
        value={safeValue}
        onChange={onChange}
        placeholder={placeholder}
      >
        <ReactQuill
          theme="snow"
          value={safeValue}
          onChange={onChange}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
        />
      </EditorBoundary>
    </div>
  );
}
