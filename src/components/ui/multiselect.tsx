import React from 'react';
import { Checkbox } from './checkbox';

export interface MultiSelectOption {
  label: string;
  value: number;
}

interface MultiSelectProps {
  options: MultiSelectOption[];
  value: number[];
  onChange: (values: number[]) => void;
  placeholder?: string;
}

export const MultiSelect: React.FC<MultiSelectProps> = ({ options, value, onChange, placeholder }) => {
  const handleToggle = (val: number) => {
    if (value.includes(val)) {
      onChange(value.filter(v => v !== val));
    } else {
      onChange([...value, val]);
    }
  };

  return (
    <div className="border rounded p-2 max-h-48 overflow-auto bg-background">
      {options.length === 0 && (
        <div className="text-muted-foreground text-sm">{placeholder || 'Aucune option'}</div>
      )}
      {options.map(opt => (
        <label key={opt.value} className="flex items-center gap-2 py-1 cursor-pointer">
          <Checkbox
            checked={value.includes(opt.value)}
            onCheckedChange={() => handleToggle(opt.value)}
          />
          <span className="text-sm">{opt.label}</span>
        </label>
      ))}
    </div>
  );
};
