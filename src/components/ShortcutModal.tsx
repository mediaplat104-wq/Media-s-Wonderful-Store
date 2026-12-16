import { X } from 'lucide-react';
import React, { useState } from 'react';
import { ShortcutItem } from '../types/browser';

interface ShortcutModalProps {
  initial?: ShortcutItem | null;
  onSave: (data: Omit<ShortcutItem, 'id'>, existingId?: string) => void;
  onClose: () => void;
}

const COLOR_SWATCHES = [
  '#2563EB',
  '#0D9488',
  '#EA580C',
  '#DC2626',
  '#7C3AED',
  '#0F172A',
  '#16A34A',
  '#D97706',
];

export const ShortcutModal: React.FC<ShortcutModalProps> = ({ initial, onSave, onClose }) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [url, setUrl] = useState(initial?.url || 'https://');
  const [category, setCategory] = useState(initial?.category || 'General');
  const [accentColor, setAccentColor] = useState(initial?.accentColor || '#2563EB');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    let cleanUrl = url.trim();
    if (!cleanTitle || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('velo://')) {
      cleanUrl = `https://${cleanUrl}`;
    }
    onSave(
      {
        title: cleanTitle,
        url: cleanUrl,
        iconText: cleanTitle.charAt(0).toUpperCase(),
        accentColor,
        category: category.trim() || 'General',
      },
      initial?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {initial ? 'Edit Website Shortcut' : 'Add Website Shortcut'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Website Name
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., MDN Web Docs"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Website URL
            </label>
            <input
              type="text"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://developer.mozilla.org"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Reference, Work, News..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Icon Tile Color
            </label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccentColor(c)}
                  className={`w-7 h-7 rounded-lg transition-transform ${
                    accentColor === c ? 'ring-2 ring-offset-2 ring-blue-500 scale-105' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700"
            >
              Save Shortcut
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
