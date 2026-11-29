import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { classworkService } from '../services/api';
import { compressImage, isCompressibleImage, formatBytes } from '../utils/imageCompression';
import { MAX_UPLOAD_BYTES } from '../lib/api';
import { friendlyContentError } from '../utils/friendlyErrors';
import { Reicon, Reillustration } from './ui/reicon';
import FolderComponent from './ui/folder-component';
import { useTheme } from '../hooks/useTheme';
import { ClassworkEntry, SubjectInfo } from '../types/homework';
import { detectSubject, CANONICAL_SUBJECT_NAMES } from '../utils/subjectDetector';
import { parseHomeworkDate } from '../utils/dateUtils';
import { cn } from '../utils/cn';
import { PageHeader } from './PageHeader';
import { SubjectCombobox } from './SubjectCombobox';
import { Ring } from "@/components/loading-ui/ring";
import { BlurTransition } from './ui/blur-transition';
interface ClassworkViewProps {
  userSection?: string;
  onOpenPreview: (url: string, filename?: string) => void;
}

const COMMON_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Social Science',
  'Hindi',
  'Computers',
  'Punjabi',
  'General Knowledge',
  'Art & Craft'
];

// Every known subject: familiar defaults first, then the full canonical list
// from subjectDetector (Physics, Chemistry, History, French, …), deduped.
const UPLOAD_SUBJECT_OPTIONS = Array.from(
  new Set([...COMMON_SUBJECTS, ...CANONICAL_SUBJECT_NAMES])
);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TAILWIND_HEX: Record<string, string> = {
  indigo: '#6366f1',
  orange: '#f97316',
  violet: '#8b5cf6',
  cyan: '#06b6d4',
  teal: '#14b8a6',
  amber: '#f59e0b',
  rose: '#f43f5e',
  blue: '#3b82f6',
  lime: '#84cc16',
  green: '#22c55e',
  sky: '#0ea5e9',
  emerald: '#10b981',
  purple: '#a855f7',
  red: '#ef4444',
  pink: '#ec4899',
  stone: '#78716c',
  slate: '#64748b',
  fuchsia: '#d946ef',
  neutral: '#a1a1aa',
};

function subjectFolderColor(subjInfo: SubjectInfo): string {
  const match = subjInfo.accentBorderClass.match(/border-l-([a-z]+)-/);
  return (match && TAILWIND_HEX[match[1]]) || TAILWIND_HEX.neutral;
}

function formatClassworkDate(dateStr?: string): string {
  if (!dateStr) return '';
  const parsed = parseHomeworkDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

function AddClassworkFolder() {
  const { resolvedTheme } = useTheme();
  const folderColor = resolvedTheme === 'dark' ? 'black' : 'white';

  return (
    <div className="relative w-full h-full" aria-hidden>
      <FolderComponent
        color={folderColor}
        size="sm"
        showCards={false}
        disableOpen
        className="w-full h-full"
      />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="transition-transform duration-300 ease-out group-hover:-translate-y-2">
          <span className="flex size-11 items-center justify-center rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-md ring-2 ring-white dark:ring-neutral-900">
            <Reicon name="plus" size={22} />
          </span>
        </div>
      </div>
    </div>
  );
}

export const ClassworkView: React.FC<ClassworkViewProps> = ({
  userSection = '',
  onOpenPreview
}) => {
  // Seeded from the last load so the list paints immediately instead of showing
  // a spinner until the first request comes back.
  const [classwork, setClasswork] = useState<ClassworkEntry[]>(
    () => classworkService.getCachedClasswork() as ClassworkEntry[]
  );
  const [sectionName] = useState<string>(userSection);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => classworkService.getCachedClasswork().length === 0
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedDateFilter, setSelectedDateFilter] = useState<'all' | 'today'>('all');

  // Modal State
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [uploadSubject, setUploadSubject] = useState<string>('Mathematics');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Only the latest fetch may write state (stale response / unmounted guard).
  const fetchIdRef = useRef(0);
  useEffect(
    () => () => {
      fetchIdRef.current = -1;
    },
    []
  );

  // Fetch Classwork
  const fetchClasswork = useCallback(async () => {
    const fetchId = ++fetchIdRef.current;
    const isCurrent = () => fetchIdRef.current === fetchId;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await classworkService.getClasswork(userSection);
      if (isCurrent()) setClasswork(list);
    } catch (err: any) {
      console.error('Fetch Classwork Error:', err);
      if (isCurrent()) {
        setErrorMessage(typeof err?.message === 'string' ? err.message : 'Unable to load classwork.');
      }
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }, [userSection]);

  useEffect(() => {
    void fetchClasswork();
  }, [fetchClasswork]);

  // Shrinks photos before upload and rejects anything still too large
  const acceptFile = async (file: File) => {
    setModalError(null);
    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()!.toLowerCase()}` : '';
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.docx'];
    if (!allowed.includes(ext)) {
      setModalError('Only homework PDFs, DOCX files, and photos (JPG, PNG, or WebP) can be shared here.');
      return;
    }
    const prepared = isCompressibleImage(file) ? await compressImage(file) : file;
    if (prepared.size > MAX_UPLOAD_BYTES) {
      setModalError(
        `This file is ${formatBytes(prepared.size)}; the maximum upload size is ${formatBytes(MAX_UPLOAD_BYTES)}.`
      );
      return;
    }
    setSelectedFile(prepared);
  };

  // Handle File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      acceptFile(e.target.files[0]);
    }
  };

  // Drag & Drop
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      acceptFile(e.dataTransfer.files[0]);
    }
  };

  // Submit Upload Form
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const finalSubject = uploadSubject === 'Other' ? customSubject.trim() : uploadSubject.trim();
    if (!finalSubject) {
      setModalError('Please select or specify a subject.');
      return;
    }
    if (!selectedFile) {
      setModalError('Please select a file to upload.');
      return;
    }

    setIsSubmitting(true);
    try {
      const newEntry = await classworkService.uploadClasswork(
        selectedFile,
        finalSubject,
        uploadTitle.trim() || undefined,
        userSection
      );

      setClasswork((prev) => [newEntry, ...prev]);
      setIsUploadOpen(false);
      setSelectedFile(null);
      setUploadTitle('');
      setCustomSubject('');
    } catch (err: any) {
      console.error('Upload Classwork Error:', err);
      setModalError(friendlyContentError(err, 'Upload failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Own Upload
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this classwork upload?')) return;
    setDeletingId(id);
    try {
      const itemToDelete = classwork.find((item) => item.id === id);
      await classworkService.deleteClasswork(id, itemToDelete?.fileId ?? undefined);
      setClasswork((prev) => prev.filter((item) => item.id !== id));
    } catch (err: any) {
      console.error('Delete Classwork Error:', err);
      alert(typeof err?.message === 'string' ? err.message : 'Failed to delete file.');
    } finally {
      setDeletingId(null);
    }
  };

  // Filter Logic
  const filteredClasswork = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const subjectKey = selectedSubject.toLowerCase();
    return classwork.filter((item) => {
      if (selectedSubject !== 'All' && item.subject.toLowerCase() !== subjectKey) return false;
      if (selectedDateFilter === 'today' && item.date !== todayStr) return false;
      return true;
    });
  }, [classwork, selectedSubject, selectedDateFilter]);

  // Extract unique subjects in current list
  const availableSubjects = useMemo(
    () => Array.from(new Set(['All', ...COMMON_SUBJECTS, ...classwork.map((c) => c.subject)])),
    [classwork]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classwork Uploads"
        description="Access and share today's class notes, slides, and documents with classmates in your section."
        badge={
          sectionName ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/50 text-xs font-medium">
              <Reicon name="user-check" size={12} className="text-sky-600 dark:text-sky-400" />
              {sectionName}
            </span>
          ) : undefined
        }
      />

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
          <div className="flex items-center gap-2 min-w-0">
            <Reicon name="alert-circle" size={16} className="text-rose-600 shrink-0" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
          <button
            onClick={fetchClasswork}
            disabled={isLoading}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? <Ring className="size-3" /> : null}
            Retry
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Subject Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar">
          {availableSubjects.map((subj) => {
            const isActive = selectedSubject === subj;
            return (
              <button
                key={subj}
                onClick={() => setSelectedSubject(subj)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 shrink-0 cursor-pointer active:scale-95',
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs font-semibold'
                    : 'bg-neutral-100/80 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
                )}
              >
                {subj}
              </button>
            );
          })}
        </div>

        {/* Date Filter Buttons */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60 text-xs">
          <button
            onClick={() => setSelectedDateFilter('all')}
            className={cn(
              'px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer',
              selectedDateFilter === 'all'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            )}
          >
            All Dates
          </button>
          <button
            onClick={() => setSelectedDateFilter('today')}
            className={cn(
              'px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer',
              selectedDateFilter === 'today'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
            )}
          >
            Today Only
          </button>
        </div>
      </div>

      {/* Classwork List / Loading / Empty State */}
      <BlurTransition
        transitionKey={
          isLoading && classwork.length === 0
            ? 'cw-loading'
            : filteredClasswork.length === 0
              ? `cw-empty:${selectedSubject}:${selectedDateFilter}`
              : `cw-grid:${selectedSubject}:${selectedDateFilter}`
        }
      >
        {isLoading && classwork.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading classwork">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#141417] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-5 w-20 rounded-full bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                  <div className="h-4 w-14 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-3/4 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-full rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                      <div className="h-2.5 w-1/3 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                    </div>
                  </div>
                </div>
                <div className="h-28 w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800/80 flex justify-between">
                  <div className="h-3 w-28 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                  <div className="h-6 w-16 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredClasswork.length === 0 ? (
          <div className="py-16 px-4 rounded-3xl border border-dashed border-neutral-300 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#141417]/50 flex flex-col items-center justify-center text-center space-y-4">
            <div className="mb-2">
              <Reillustration name="classwork-empty" size="md" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
                No classwork uploaded yet
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {selectedSubject !== 'All'
                  ? `No classwork found for ${selectedSubject}.`
                  : selectedDateFilter === 'today'
                  ? 'No classwork uploaded for today yet.'
                  : `Be the first to upload classwork notes for ${sectionName}!`}
              </p>
            </div>
            <button
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium hover:bg-neutral-800 transition-colors shadow-2xs cursor-pointer"
            >
              <Reicon name="plus" size={14} preset="scale" className="w-3.5 h-3.5" />
              <span>Upload Today's Classwork</span>
            </button>
          </div>
        ) : (
          <div className={cn(
            'mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 transition-opacity',
            isLoading && classwork.length > 0 && 'opacity-60'
          )}>
            {filteredClasswork.map((item) => {
              const subjInfo: SubjectInfo = detectSubject(item.subject);
              const folderColor = subjectFolderColor(subjInfo);
              const rawTitle = typeof item.title === 'string' ? item.title.trim() : '';
              const displayTitle = rawTitle || item.originalFilename || 'Untitled';
              const uploaderName = (item.studentId || '').trim() || 'Unknown';
              const uploaderInitials = uploaderName
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part: string) => part[0]?.toUpperCase() ?? '')
                .join('') || '?';

              return (
                <div
                  key={item.id}
                  className="group relative rounded-2xl p-2 flex flex-col items-center transition-all duration-200"
                >
                  <div className="w-full max-w-[209px] aspect-[209/176] shrink-0">
                    <FolderComponent
                      color={folderColor}
                      size="sm"
                      className="w-full h-full cursor-pointer"
                      onClick={() => onOpenPreview(item.fileUrl, item.originalFilename)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${displayTitle}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenPreview(item.fileUrl, item.originalFilename);
                        }
                      }}
                    />
                  </div>

                  {item.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                      className="absolute right-4 top-4 z-10 flex size-8 items-center justify-center rounded-full border border-neutral-200/80 bg-white/90 text-rose-500 shadow-sm backdrop-blur-sm transition-all hover:border-rose-200 hover:bg-white hover:text-rose-600 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 dark:border-neutral-700 dark:bg-neutral-900/90 dark:hover:border-rose-800 dark:hover:bg-neutral-900 dark:hover:text-rose-400"
                      aria-label={`Delete ${displayTitle}`}
                      title="Delete Upload"
                    >
                      {deletingId === item.id ? (
                        <Ring className="size-3.5" />
                      ) : (
                        <Reicon name="trash-2" size={15} />
                      )}
                    </button>
                  )}

                  <div className="mt-4 w-full max-w-[220px] text-center">
                    <h4
                      className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug truncate"
                      title={displayTitle}
                    >
                      {displayTitle}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-neutral-400 dark:text-neutral-500 truncate">
                      {formatClassworkDate(item.date)} · {item.subject}
                    </p>
                  </div>

                  <div className="mt-4 w-full flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-neutral-400 dark:text-neutral-500 text-[11px] min-w-0">
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-neutral-900 dark:bg-neutral-100 text-[9px] font-bold text-white dark:text-neutral-900"
                        aria-hidden
                      >
                        {uploaderInitials}
                      </span>
                      <span className="truncate font-medium text-neutral-600 dark:text-neutral-400">
                        {uploaderName}
                        {item.isOwner ? ' · You' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11px] text-neutral-300 dark:text-neutral-600 tabular-nums">
                        {formatFileSize(item.fileSize)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add Classwork Card */}
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="group relative rounded-2xl p-2 flex flex-col items-center transition-all duration-200 cursor-pointer active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <div className="w-full max-w-[209px] aspect-[209/176] shrink-0">
                <AddClassworkFolder />
              </div>

              <div className="mt-4 w-full max-w-[220px] text-center">
                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug block truncate">
                  Upload Classwork
                </span>
                <span className="mt-0.5 text-[11px] text-neutral-400 dark:text-neutral-500 block truncate">
                  Share notes or files with your section
                </span>
              </div>
            </button>
          </div>
        )}
      </BlurTransition>

      {/* Upload Classwork Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#141417] border border-neutral-200 dark:border-neutral-800 shadow-2xl p-6 space-y-6 relative">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                  <Reicon name="upload-cloud" size={20} preset="lift" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    Upload Classwork
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Sharing with <span className="font-semibold text-neutral-700 dark:text-neutral-300">{sectionName}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsUploadOpen(false)}
                className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors cursor-pointer"
              >
                <Reicon name="x" size={16} />
              </button>
            </div>

            {/* Modal Error */}
            {modalError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-medium leading-relaxed flex items-start gap-2">
                <Reicon name="alert-circle" size={16} className="shrink-0 text-rose-600 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleUploadSubmit} className="space-y-4">
              {/* Subject Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Subject *
                </label>
                <SubjectCombobox
                  value={uploadSubject}
                  onChange={setUploadSubject}
                  aria-label="Subject"
                  options={[
                    ...UPLOAD_SUBJECT_OPTIONS.map((s) => ({ value: s, label: s })),
                    { value: 'Other', label: 'Other / Custom Subject' },
                  ]}
                />
              </div>

              {/* Custom Subject Input if 'Other' */}
              {uploadSubject === 'Other' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Custom Subject Name *
                  </label>
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="e.g. Economics, French, Robotics"
                    className="w-full text-xs sm:text-sm h-11 px-3.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
                  />
                </div>
              )}

              {/* Title / Note Optional */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Title or Topic <span className="font-normal text-neutral-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. Chapter 4 Class Notes & Handout"
                  className="w-full text-xs sm:text-sm h-11 px-3.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
                />
              </div>

              {/* File Dropzone */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Select File *
                </label>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  className={cn(
                    'border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer relative',
                    selectedFile
                      ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-neutral-300 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-900/50'
                  )}
                >
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept="image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.jpg,.jpeg,.png,.webp,.pdf,.docx"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />

                  {selectedFile ? (
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300">
                        <Reicon name="circle-check" size={20} className="text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 max-w-[200px] truncate">
                          {selectedFile.name}
                        </p>
                        <span className="text-[10px] text-neutral-400">
                          {formatFileSize(selectedFile.size)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="w-10 h-10 rounded-2xl bg-neutral-100 dark:bg-neutral-800 mx-auto flex items-center justify-center text-neutral-400">
                        <Reicon name="upload-cloud" size={20} preset="lift" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          Click to choose a file or drag & drop here
                        </p>
                        <p className="text-[10px] text-neutral-400 mt-0.5">
                          JPG, PNG, WebP, PDF, or DOCX (photos are compressed automatically)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedFile}
                  className="px-5 py-2 rounded-2xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  {isSubmitting ? (
                    <>
                      <Ring className="size-3.5" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Reicon name="upload-cloud" size={14} preset="lift" />
                      <span>Upload</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
