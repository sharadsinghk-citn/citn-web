"use client";

interface MarkInputProps {
  label: string;
  max: number;
  value: number;
  setValue: (v: number) => void;
}

export default function MarkInput({ label, max, value, setValue }: MarkInputProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} (Max {max})
      </label>
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        onChange={(e) => {
          const val = Math.min(Number(e.target.value), max);
          setValue(val);
        }}
        className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      />
    </div>
  );
}