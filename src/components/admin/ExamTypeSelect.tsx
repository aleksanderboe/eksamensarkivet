import { EXAM_TYPES, type ExamType } from "../../types";

interface ExamTypeSelectProps {
  id?: string;
  value: ExamType;
  onChange: (value: ExamType) => void;
  className?: string;
}

export default function ExamTypeSelect({
  id,
  value,
  onChange,
  className = "mt-1 w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-ink-900",
}: ExamTypeSelectProps) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value as ExamType)}
      className={className}
    >
      {EXAM_TYPES.map((type) => (
        <option key={type} value={type}>
          {type}
        </option>
      ))}
    </select>
  );
}
