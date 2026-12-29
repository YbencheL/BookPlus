import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const DEFAULT_LANGUAGES = [
  { code: 'en', shortLabel: 'EN', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'fr', shortLabel: 'FR', label: 'French', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'ar', shortLabel: 'AR', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
];

function FlagIcon({ code, className = 'w-5 h-3.5' }) {
  const baseClass = `${className} rounded-[2px] ring-1 ring-on-surface/15 shrink-0 block overflow-hidden`;

  switch (code) {
    case 'fr':
      return (
        <svg
          viewBox="0 0 21 14"
          className={baseClass}
          aria-hidden="true"
          focusable="false"
        >
          <rect width="7" height="14" x="0" y="0" fill="#0055A4" />
          <rect width="7" height="14" x="7" y="0" fill="#FFFFFF" />
          <rect width="7" height="14" x="14" y="0" fill="#EF4135" />
        </svg>
      );

    case 'ar':
    case 'ma':
      return (
        <svg
          viewBox="0 0 21 14"
          className={baseClass}
          aria-hidden="true"
          focusable="false"
        >
          <rect width="21" height="14" fill="#C1272D" />
          <polygon
            points="10.5,3.5 12.56,9.83 7.17,5.92 13.83,5.92 8.44,9.83"
            fill="none"
            stroke="#006233"
            strokeWidth="0.95"
            strokeLinejoin="miter"
          />
        </svg>
      );

    case 'en':
    default:
      return (
        <svg
          viewBox="0 0 21 14"
          className={baseClass}
          aria-hidden="true"
          focusable="false"
        >
          <rect width="21" height="14" fill="#012169" />
          <path d="M0 0L21 14M21 0L0 14" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M0 0L21 14M21 0L0 14" stroke="#C8102E" strokeWidth="1.2" />
          <path d="M10.5 0V14M0 7H21" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M10.5 0V14M0 7H21" stroke="#C8102E" strokeWidth="2.2" />
        </svg>
      );
  }
}

export default function LanguageSwitcher({
  locale = 'en',
  onChange,
  languages = DEFAULT_LANGUAGES,
  open: controlledOpen,
  onToggle,
  onClose,
  dark = false,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? Boolean(controlledOpen) : internalOpen;

  const items = Array.isArray(languages) && languages.length > 0 ? languages : DEFAULT_LANGUAGES;
  const activeLanguage = items.find((lang) => lang.code === locale) || items[0];

  function closeMenu() {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalOpen(false);
    }
  }

  function toggleMenu() {
    if (isControlled) {
      onToggle?.();
    } else {
      setInternalOpen((prev) => !prev);
    }
  }

  function openMenu() {
    if (isControlled) {
      if (!isOpen) onToggle?.();
    } else {
      setInternalOpen(true);
    }
  }

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        if (isControlled) {
          onClose?.();
        } else {
          setInternalOpen(false);
        }
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (isControlled) {
          onClose?.();
        } else {
          setInternalOpen(false);
        }
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isControlled, onClose]);

  function handleSelect(code) {
    if (typeof onChange === 'function' && code !== locale) {
      onChange(code);
    }
    closeMenu();
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu();
      const targetIndex = event.key === 'ArrowDown' ? 0 : items.length - 1;
      requestAnimationFrame(() => {
        optionRefs.current[targetIndex]?.focus();
      });
    }
  }

  function handleOptionKeyDown(event, index) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (index + 1) % items.length;
      optionRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (index - 1 + items.length) % items.length;
      optionRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      optionRefs.current[items.length - 1]?.focus();
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleMenu}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={`${activeLanguage.nativeLabel} (${activeLanguage.shortLabel})`}
        className={`inline-flex items-center gap-1.5 border rounded-md px-2 py-1.5 text-label-md transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
          dark
            ? isOpen
              ? 'bg-white/15 text-white border-white/25'
              : 'bg-transparent text-white border-transparent hover:bg-white/10'
            : isOpen
              ? 'bg-surface-container text-on-surface border-outline-variant'
              : 'bg-surface text-on-surface border-transparent hover:border-outline-variant'
        }`}
      >
        <FlagIcon code={activeLanguage.code} />
        <span className="font-bold tracking-wide leading-none tabular-nums">
          {activeLanguage.shortLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-120 ${
            dark ? 'text-white/80' : 'text-on-surface-variant'
          } ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Language"
          className="absolute end-0 mt-3 w-56 rounded-lg bg-surface border border-outline-variant shadow-lg py-1.5 z-50"
        >
          {items.map((lang, index) => {
            const isSelected = lang.code === activeLanguage.code;
            return (
              <li key={lang.code} role="presentation">
                <button
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(lang.code)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-start transition-colors duration-120 ${
                    isSelected
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors duration-120 ${
                        isSelected
                          ? 'border-primary bg-surface'
                          : 'border-outline bg-surface'
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-primary" />}
                    </span>
                    <FlagIcon code={lang.code} />
                    <span
                      dir={lang.dir}
                      className={`text-body-md truncate ${
                        isSelected ? 'font-semibold' : 'font-normal'
                      }`}
                    >
                      {lang.nativeLabel}
                    </span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-label-sm font-semibold tabular-nums shrink-0 ${
                      isSelected
                        ? 'bg-primary/10 text-primary'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {lang.shortLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
