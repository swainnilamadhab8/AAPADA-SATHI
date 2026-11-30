import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { FieldVoiceHelp } from './FieldVoiceHelp';
import { VoiceInput } from './VoiceInput';

export { VoiceInput };

interface BaseFieldProps {
  label: string;
  helperText?: string;
  error?: string;
  required?: boolean;
  enableVoice?: boolean;
  onVoiceChange?: (nextValue: string) => void;
  showVoiceHelp?: boolean;
  voiceHelpEn?: string;
  voiceHelpOr?: string;
  voiceExampleEn?: string;
  voiceExampleOr?: string;
}

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'>,
    BaseFieldProps {}

export function TextInput({
  label,
  helperText,
  error,
  required,
  enableVoice = false,
  onVoiceChange,
  showVoiceHelp = true,
  voiceHelpEn,
  voiceHelpOr,
  voiceExampleEn,
  voiceExampleOr,
  className = '',
  ...props
}: TextInputProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const showVoice =
    enableVoice &&
    !props.disabled &&
    !props.readOnly &&
    typeof props.value === 'string';

  const handleVoiceChange = (nextValue: string) => {
    if (onVoiceChange) {
      onVoiceChange(nextValue);
      return;
    }
    if (props.onChange) {
      const target = {
        ...(inputRef.current ? { name: inputRef.current.name, id: inputRef.current.id } : {}),
        value: nextValue,
      } as HTMLInputElement;
      props.onChange({
        target,
        currentTarget: target,
      } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-base font-semibold text-slate-900">
          {label}
          {required && <span className="text-red-600 ml-1">*</span>}
        </label>
        {showVoiceHelp && (
          <FieldVoiceHelp
            label={label}
            enGuidance={voiceHelpEn}
            orGuidance={voiceHelpOr}
            exampleEn={voiceExampleEn}
            exampleOr={voiceExampleOr}
          />
        )}
      </div>
      <input
        ref={inputRef}
        id={id}
        aria-invalid={Boolean(error)}
        className={[
          'w-full min-h-12 px-4 py-3 text-base rounded-xl bg-white text-slate-900',
          'border-2 transition-colors placeholder:text-slate-400',
          error
            ? 'border-red-500 focus:border-red-600'
            : 'border-slate-300 focus:border-royal-600',
          className,
        ].join(' ')}
        {...props}
      />
      {showVoice && (
        <VoiceInput
          currentValue={props.value as string}
          onChangeValue={handleVoiceChange}
          disabled={props.disabled || props.readOnly}
        />
      )}
      {error ? (
        <p className="text-sm font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : (
        helperText && <p className="text-sm text-slate-600">{helperText}</p>
      )}
    </div>
  );
}

export interface TextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>,
    BaseFieldProps {}

export function TextArea({
  label,
  helperText,
  error,
  required,
  enableVoice = true,
  onVoiceChange,
  showVoiceHelp = true,
  voiceHelpEn,
  voiceHelpOr,
  voiceExampleEn,
  voiceExampleOr,
  className = '',
  rows = 3,
  ...props
}: TextAreaProps) {
  const id = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const showVoice =
    enableVoice &&
    !props.disabled &&
    !props.readOnly &&
    typeof props.value === 'string';

  const handleVoiceChange = (nextValue: string) => {
    if (onVoiceChange) {
      onVoiceChange(nextValue);
      return;
    }
    if (props.onChange) {
      const target = {
        ...(textareaRef.current
          ? { name: textareaRef.current.name, id: textareaRef.current.id }
          : {}),
        value: nextValue,
      } as HTMLTextAreaElement;
      props.onChange({
        target,
        currentTarget: target,
      } as React.ChangeEvent<HTMLTextAreaElement>);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-base font-semibold text-slate-900">
          {label}
          {required && <span className="text-red-600 ml-1">*</span>}
        </label>
        {showVoiceHelp && (
          <FieldVoiceHelp
            label={label}
            enGuidance={voiceHelpEn}
            orGuidance={voiceHelpOr}
            exampleEn={voiceExampleEn}
            exampleOr={voiceExampleOr}
          />
        )}
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={[
          'w-full px-4 py-3 text-base rounded-xl bg-white text-slate-900',
          'border-2 transition-colors placeholder:text-slate-400',
          error
            ? 'border-red-500 focus:border-red-600'
            : 'border-slate-300 focus:border-royal-600',
          className,
        ].join(' ')}
        {...props}
      />
      {showVoice && (
        <VoiceInput
          currentValue={props.value as string}
          onChangeValue={handleVoiceChange}
          disabled={props.disabled || props.readOnly}
        />
      )}
      {error ? (
        <p className="text-sm font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : (
        helperText && <p className="text-sm text-slate-600">{helperText}</p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id'>,
    BaseFieldProps {
  options: SelectOption[];
  placeholder?: string;
}

export function SelectField({
  label,
  helperText,
  error,
  required,
  showVoiceHelp = true,
  voiceHelpEn,
  voiceHelpOr,
  voiceExampleEn,
  voiceExampleOr,
  options,
  placeholder,
  className = '',
  ...props
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-base font-semibold text-slate-900">
          {label}
          {required && <span className="text-red-600 ml-1">*</span>}
        </label>
        {showVoiceHelp && (
          <FieldVoiceHelp
            label={label}
            enGuidance={voiceHelpEn}
            orGuidance={voiceHelpOr}
            exampleEn={voiceExampleEn}
            exampleOr={voiceExampleOr}
          />
        )}
      </div>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={[
          'w-full min-h-12 px-4 py-3 text-base rounded-xl bg-white text-slate-900',
          'border-2 transition-colors',
          error
            ? 'border-red-500 focus:border-red-600'
            : 'border-slate-300 focus:border-royal-600',
          className,
        ].join(' ')}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-sm font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : (
        helperText && <p className="text-sm text-slate-600">{helperText}</p>
      )}
    </div>
  );
}

export interface ToggleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleSwitch({ label, description, checked, onChange }: ToggleSwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-2 min-h-12">
      <label htmlFor={id} className="flex-1 cursor-pointer">
        <span className="block text-base font-semibold text-slate-900">{label}</span>
        {description && <span className="block text-sm text-slate-600 mt-0.5">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={[
          'relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200',
          checked ? 'bg-teal-600' : 'bg-slate-300',
        ].join(' ')}
      >
        <span
          className={[
            'pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow transition duration-200',
            checked ? 'translate-x-6' : 'translate-x-0',
          ].join(' ')}
        />
      </button>
    </div>
  );
}

export interface OptionCardItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

export interface OptionCardGroupProps {
  label: string;
  options: OptionCardItem[];
  value: string;
  onChange: (value: string) => void;
}

export function OptionCardGroup({ label, options, value, onChange }: OptionCardGroupProps) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label={label}>
      <p className="text-base font-semibold text-slate-900">{label}</p>
      <div className="grid grid-cols-1 gap-2.5">
        {options.map((item) => {
          const selected = value === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(item.value)}
              className={[
                'w-full min-h-14 px-4 py-3 rounded-xl border-2 flex items-center justify-between gap-3 text-left transition-colors',
                selected
                  ? 'border-royal-600 bg-royal-50 text-navy-900'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300',
              ].join(' ')}
            >
              <span className="flex items-center gap-3">
                {item.icon && <span className="text-royal-600 shrink-0">{item.icon}</span>}
                <span className="text-base font-semibold">{item.label}</span>
              </span>
              <span
                className={[
                  'h-6 w-6 rounded-full flex items-center justify-center border-2 shrink-0',
                  selected
                    ? 'bg-royal-600 border-royal-600 text-white'
                    : 'border-slate-300 bg-white',
                ].join(' ')}
              >
                {selected && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface SearchInputProps {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  clearLabel?: string;
  enableVoice?: boolean;
  showVoiceHelp?: boolean;
  voiceHelpEn?: string;
  voiceHelpOr?: string;
}

export function SearchInput({
  label,
  placeholder,
  value,
  onChange,
  clearLabel = 'Clear',
  enableVoice = true,
  showVoiceHelp = true,
  voiceHelpEn,
  voiceHelpOr,
}: SearchInputProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <label htmlFor={id} className="sr-only">
            {label}
          </label>
          <Search
            className="h-5 w-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id={id}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full min-h-12 pl-11 pr-11 py-2.5 text-base rounded-xl bg-white text-slate-900 border-2 border-slate-300 focus:border-royal-600 placeholder:text-slate-400 transition-colors"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label={clearLabel}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {showVoiceHelp && (
          <FieldVoiceHelp
            label={label}
            enGuidance={voiceHelpEn}
            orGuidance={voiceHelpOr}
          />
        )}
      </div>
      {enableVoice && <VoiceInput currentValue={value} onChangeValue={onChange} />}
    </div>
  );
}

export interface SearchableSelectProps {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  error?: string;
  required?: boolean;
  showVoiceHelp?: boolean;
  voiceHelpEn?: string;
  voiceHelpOr?: string;
}

export function SearchableSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  emptyText = 'No options found.',
  disabled = false,
  error,
  required,
  showVoiceHelp = true,
  voiceHelpEn,
  voiceHelpOr,
}: SearchableSelectProps) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-base font-semibold text-slate-900">
          {label}
          {required && <span className="text-red-600 ml-1">*</span>}
        </label>
        {showVoiceHelp && (
          <FieldVoiceHelp
            label={label}
            enGuidance={voiceHelpEn}
            orGuidance={voiceHelpOr}
          />
        )}
      </div>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
          setQuery('');
        }}
        className={[
          'w-full min-h-12 px-4 py-3 text-base rounded-xl bg-white text-left flex items-center justify-between gap-2 border-2 transition-colors',
          disabled ? 'opacity-50 cursor-not-allowed bg-slate-100' : 'cursor-pointer',
          error
            ? 'border-red-500'
            : open
              ? 'border-royal-600'
              : 'border-slate-300 hover:border-royal-600',
        ].join(' ')}
      >
        <span className={selectedOption ? 'text-slate-900 truncate' : 'text-slate-400 truncate'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className="h-5 w-5 text-slate-500 shrink-0" aria-hidden="true" />
      </button>

      {open && !disabled && (
        <div className="z-40 mt-1 w-full rounded-xl bg-white border-2 border-royal-600 shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-200 flex items-center gap-2 bg-slate-50">
            <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              autoFocus
              className="w-full text-sm bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <ul role="listbox" className="max-h-52 overflow-y-auto divide-y divide-slate-100">
            {filteredOptions.length === 0 ? (
              <li className="px-4 py-3 text-sm text-slate-500">{emptyText}</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={[
                        'w-full px-4 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors',
                        isSelected
                          ? 'bg-royal-50 text-royal-700 font-bold'
                          : 'text-slate-800 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {error && (
        <p className="text-sm font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
