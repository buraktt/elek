import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "./input";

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
  placeholder = "Add tags...",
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
  const tags: Tag[] = value.map(id => ({ id, label: getLabel ? getLabel(id) : id }));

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
      setSelectedIndex(prev =>
        prev < suggestions.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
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
    onChange(value.filter(id => id !== tagId));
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
      <div className="flex flex-wrap gap-2 p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 min-h-[40px] focus-within:ring-2 focus-within:ring-cyan-600">
        {tags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 px-2 py-1 text-sm bg-cyan-100 dark:bg-cyan-900 text-cyan-700 dark:text-cyan-300 rounded"
          >
            {tag.label}
            <button
              type="button"
              onClick={() => removeTag(tag.id)}
              className="hover:bg-cyan-200 dark:hover:bg-cyan-800 rounded-full p-0.5"
              disabled={disabled}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <Input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="flex-1 border-0 p-0 h-6 focus:ring-0 bg-transparent"
          disabled={disabled}
        />
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.id}
              type="button"
              onClick={() => handleSuggestionClick(suggestion)}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                index === selectedIndex ? "bg-cyan-50 dark:bg-cyan-900" : ""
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