import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface Tag {
  id: string;
  label: string;
}

interface TagsInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  onSearch?: (query: string) => Promise<Tag[]>;
  getLabel?: (id: string) => string;
  disabled?: boolean;
}

export function TagsInput({
  value,
  onChange,
  placeholder = "Etiket ekle...",
  onSearch,
  getLabel,
  disabled = false,
}: TagsInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<Tag[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Convert value array to tags with labels
  const tags: Tag[] = value.map((id) => ({ id, label: getLabel ? getLabel(id) : id }));

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setInputValue(query);
    setSelectedIndex(-1);

    if (query.length > 0 && onSearch) {
      try {
        const results = await onSearch(query);
        setSuggestions(results);
        setShowSuggestions(true);
      } catch (error) {
        console.error("Error searching:", error);
        setSuggestions([]);
        setShowSuggestions(false);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIndex >= 0 && suggestions[selectedIndex]) {
        addTag(suggestions[selectedIndex]);
      } else if (inputValue.trim() && !value.includes(inputValue.trim())) {
        addTag({ id: inputValue.trim(), label: inputValue.trim() });
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setSelectedIndex(-1);
    } else if (e.key === "Backspace" && inputValue === "" && tags.length > 0) {
      removeTag(tags[tags.length - 1].id);
    }
  };

  const addTag = (tag: Tag) => {
    if (!value.includes(tag.id)) {
      onChange([...value, tag.id]);
    }
    setInputValue("");
    setSuggestions([]);
    setShowSuggestions(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  const removeTag = (tagId: string) => {
    onChange(value.filter((id) => id !== tagId));
  };

  const handleSuggestionClick = (tag: Tag) => {
    addTag(tag);
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
        setSelectedIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative">
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface p-1.5 focus-within:border-accent">
        {tags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 rounded bg-accent-soft px-2 py-0.5 text-xs text-accent-ink"
          >
            {tag.label}
            <button
              type="button"
              onClick={() => removeTag(tag.id)}
              className="rounded p-0.5 hover:bg-accent/10"
              disabled={disabled}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="h-6 min-w-24 flex-1 border-0 bg-transparent px-1 text-sm text-ink placeholder:text-ink-faint focus-visible:shadow-none"
          disabled={disabled}
        />
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-line bg-surface"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.id}
              type="button"
              onClick={() => handleSuggestionClick(suggestion)}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-surface-muted ${
                index === selectedIndex ? "bg-accent-soft text-accent-ink" : ""
              }`}
            >
              {suggestion.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
