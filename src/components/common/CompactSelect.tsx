import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';

export interface CompactSelectOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
}

interface CompactSelectProps {
  value: string;
  options: CompactSelectOption[];
  onChange: (value: string) => void;
  modalTitle?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerTextClassName?: string;
}

export const CompactSelect: React.FC<CompactSelectProps> = ({
  value,
  options,
  onChange,
  modalTitle = 'Select Option',
  placeholder = 'Select...',
  ariaLabel,
  disabled = false,
  className = '',
  triggerTextClassName = '',
}) => {
  const [open, setOpen] = useState(false);
  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || modalTitle}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen(true)}
        className={`flex items-center justify-between gap-1 text-left min-w-0 disabled:opacity-50 ${
          className ||
          'h-7 px-2 text-[10.5px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950 text-slate-900 dark:text-white'
        }`}
      >
        <span className={`truncate ${triggerTextClassName}`}>{displayLabel}</span>
        <ChevronDown className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 backdrop-blur-[1px] p-3"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-xs sm:max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[76dvh]"
              role="listbox"
              aria-label={ariaLabel || modalTitle}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-sky-50/85 dark:bg-slate-800/75 shrink-0">
                <span className="text-[10.5px] sm:text-xs font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-100 truncate">
                  {modalTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0"
                  aria-label="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-1.5 space-y-1 overflow-y-auto">
                {options.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={`${opt.value}-${opt.label}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setOpen(false);
                        onChange(opt.value);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 transition-colors border ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600'
                          : 'bg-white dark:bg-slate-900 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {opt.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black tracking-tight shrink-0 tabular-score ${
                              isSelected
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[11px] sm:text-xs font-bold leading-snug truncate ${
                              isSelected
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {opt.label}
                          </div>
                          {opt.subtitle && (
                            <div className="text-[9.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
