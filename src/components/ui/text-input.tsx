import { cn } from "@/lib/ui/cn";

type TextInputProps = Readonly<{
  id: string;
  name: string;
  type?: "text" | "email" | "password" | "tel";
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  value?: string;
  defaultValue?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  className?: string;
}>;

export function TextInput({
  id,
  name,
  type = "text",
  inputMode,
  placeholder,
  required,
  minLength,
  maxLength,
  value,
  defaultValue,
  onChange,
  className,
}: TextInputProps) {
  return (
    <input
      id={id}
      name={name}
      type={type}
      inputMode={inputMode}
      placeholder={placeholder}
      required={required}
      minLength={minLength}
      maxLength={maxLength}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      className={cn(
        "h-12 w-full rounded-2xl border border-border bg-surface-elevated px-4 text-base md:text-sm text-foreground placeholder:text-foreground-muted outline-none transition-all focus:border-gold/50 focus:shadow-gold focus:bg-white",
        className,
      )}
    />
  );
}
