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
  className = "select-field",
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
