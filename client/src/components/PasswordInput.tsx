import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "name"> & { id: string; name?: string };

/** A password field with a button that shows the text. `name` tells screen readers which field the button belongs to. */
export default function PasswordInput({ name = "password", className = "", ...input }: Props) {
    const [shown, setShown] = useState(false);
    const field = useRef<HTMLInputElement>(null);

    // Hidden again on submit, so browsers don't remember the password as ordinary text.
    useEffect(() => {
        const form = field.current?.form;
        const hide = () => setShown(false);
        form?.addEventListener("submit", hide);
        return () => form?.removeEventListener("submit", hide);
    }, []);

    return (
        <div className="relative">
            <input
                {...input}
                ref={field}
                type={shown ? "text" : "password"}
                spellCheck={false}
                autoCapitalize="none"
                className={`w-full pr-10 pb-2 pt-1 text-sm bg-transparent border-b border-outline-variant/60 focus:border-secondary focus:outline-none transition-colors ${className}`}
            />
            <button
                type="button"
                onClick={() => setShown(!shown)}
                aria-label={`${shown ? "Hide" : "Show"} ${name}`}
                aria-controls={input.id}
                className="absolute inset-y-0 right-0 w-9 flex items-center justify-center text-black/65 hover:text-primary cursor-pointer"
            >
                {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
        </div>
    );
}
