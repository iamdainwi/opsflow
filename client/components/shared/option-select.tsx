'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

interface OptionSelectProps<T extends string> {
  value: T | null | undefined;
  onChange: (value: T) => void;
  options: readonly Option<T>[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

export function OptionSelect<T extends string>({
  value,
  onChange,
  options,
  placeholder,
  id,
  disabled,
  invalid,
  className,
}: OptionSelectProps<T>) {
  return (
    <Select
      value={value ?? null}
      onValueChange={(next) => next !== null && onChange(next as T)}
      items={options as Option<T>[]}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={className} aria-invalid={invalid}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
