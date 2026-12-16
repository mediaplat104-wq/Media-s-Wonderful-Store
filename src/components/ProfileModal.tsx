import { Check, Plus, Settings, UserCheck, X } from 'lucide-react';
import React, { useState } from 'react';
import { UserProfile } from '../types/browser';

interface ProfileModalProps {
  profiles: UserProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onCreateProfile: (name: string, email: string, role: string) => void;
  onOpenAccountSettings: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onCreateProfile,
  onOpenAccountSettings,
  onClose,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Personal');

  const active = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProfile(name.trim(), email.trim() || 'user@velobrowser.app', role.trim() || 'Profile');
    setName('');
    setEmail('');
    setCreating(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px]" onClick={onClose}>
      <div
        className="absolute top-20 right-4 w-[320px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xl p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={active.avatarUrl}
              alt={active.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-zinc-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{active.name}</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">{active.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
            aria-label="Close profile menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-200/80 dark:border-zinc-800">
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 px-1">
            Switch Browser Profile
          </div>
          {profiles.map((profile) => {
            const isSelected = profile.id === activeProfileId;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => {
                  onSelectProfile(profile.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{profile.name}</div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                      {profile.role}
                    </div>
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {creating ? (
          <form
            onSubmit={handleSubmit}
            className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-zinc-800"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Profile name"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address (optional)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Label (e.g., Work, Gaming)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Create Profile
              </button>
            </div>
          </form>
        ) : (
          <div className="pt-2 border-t border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenAccountSettings();
                onClose();
              }}
              className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Manage Account</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-zinc-500 px-1">
          <UserCheck className="w-3.5 h-3.5" />
          <span>Bookmarks, history, and themes isolate per profile.</span>
        </div>
      </div>
    </div>
  );
};
