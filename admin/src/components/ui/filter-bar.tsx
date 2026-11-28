import { Search, X } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { TagsInput } from "./tags-input";

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  messageSearch?: string;
  onMessageSearchChange?: (value: string) => void;
  isActive?: boolean | "all";
  onIsActiveChange?: (value: boolean | "all") => void;
  role?: string;
  onRoleChange?: (value: string) => void;
  availableRoles?: string[];
  category?: string;
  onCategoryChange?: (value: string) => void;
  availableCategories?: Array<{ _id: string; label: string }>;
  platform?: string;
  onPlatformChange?: (value: string) => void;
  availablePlatforms?: string[];
  provider?: string;
  onProviderChange?: (value: string) => void;
  availableProviders?: string[];
  type?: string;
  onTypeChange?: (value: string) => void;
  availableTypes?: string[];
  user?: string;
  onUserChange?: (value: string) => void;
  onUserSearch?: (query: string) => Promise<Array<{ id: string; label: string }>>;
  getUserLabel?: (id: string) => string;
  question?: string;
  onQuestionChange?: (value: string) => void;
  onQuestionSearch?: (query: string) => Promise<Array<{ id: string; label: string }>>;
  getQuestionLabel?: (id: string) => string;
  participants?: string[];
  onParticipantsChange?: (value: string[]) => void;
  onParticipantsSearch?: (query: string) => Promise<Array<{ id: string; label: string }>>;
  getParticipantsLabel?: (id: string) => string;
  searchPlaceholder?: string;
  onClearFilters: () => void;
}

export function FilterBar({
  search,
  onSearchChange,
  messageSearch,
  onMessageSearchChange,
  isActive,
  onIsActiveChange,
  role,
  onRoleChange,
  availableRoles,
  category,
  onCategoryChange,
  availableCategories,
  platform,
  onPlatformChange,
  availablePlatforms,
  provider,
  onProviderChange,
  availableProviders,
  type,
  onTypeChange,
  availableTypes,
  user,
  onUserChange,
  onUserSearch,
  getUserLabel,
  question,
  onQuestionChange,
  onQuestionSearch,
  getQuestionLabel,
  participants,
  onParticipantsChange,
  onParticipantsSearch,
  getParticipantsLabel,
  searchPlaceholder = "Search...",
  onClearFilters,
}: FilterBarProps) {
  const hasActiveFilters =
    search ||
    messageSearch ||
    (isActive !== undefined && isActive !== "all") ||
    role ||
    category ||
    platform ||
    provider ||
    type ||
    user ||
    question ||
    (participants && participants.length > 0);

  return (
    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700 space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            title="Clear filters"
            className="gap-2"
          >
            <X className="w-4 h-4" />
            Clear
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {isActive !== undefined && onIsActiveChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Status
            </label>
            <select
              value={String(isActive)}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "all") {
                  onIsActiveChange("all");
                } else {
                  onIsActiveChange(val === "true");
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="all">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        )}

        {availableRoles && availableRoles.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Role
            </label>
            <select
              value={role || ""}
              onChange={(e) => onRoleChange?.(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="">All Roles</option>
              {availableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        )}

        {availableCategories && availableCategories.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Category
            </label>
            <select
              value={category || ""}
              onChange={(e) => onCategoryChange?.(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="">All Categories</option>
              {availableCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {availablePlatforms && availablePlatforms.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Platform
            </label>
            <select
              value={platform || ""}
              onChange={(e) => onPlatformChange?.(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="">All Platforms</option>
              {availablePlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        )}

        {availableProviders && availableProviders.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Provider
            </label>
            <select
              value={provider || ""}
              onChange={(e) => onProviderChange?.(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="">All Providers</option>
              {availableProviders.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        )}

        {type !== undefined && onTypeChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Type
            </label>
            <select
              value={type || ""}
              onChange={(e) => onTypeChange?.(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              <option value="">All Types</option>
              {availableTypes?.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        {user !== undefined && onUserChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              User
            </label>
            {onUserSearch ? (
              <TagsInput
                value={user ? [user] : []}
                onChange={(users) => onUserChange(users.length > 0 ? users[0] : "")}
                onSearch={onUserSearch}
                getLabel={getUserLabel}
                placeholder="Search and select user..."
              />
            ) : (
              <input
                type="text"
                value={user || ""}
                onChange={(e) => onUserChange(e.target.value)}
                placeholder="Enter user ID..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            )}
          </div>
        )}

        {question !== undefined && onQuestionChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Question
            </label>
            {onQuestionSearch ? (
              <TagsInput
                value={question ? [question] : []}
                onChange={(qs) => onQuestionChange(qs.length > 0 ? qs[0] : "")}
                onSearch={onQuestionSearch}
                getLabel={getQuestionLabel}
                placeholder="Search and select question..."
              />
            ) : (
              <input
                type="text"
                value={question || ""}
                onChange={(e) => onQuestionChange(e.target.value)}
                placeholder="Enter question ID..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            )}
          </div>
        )}

        {messageSearch !== undefined && onMessageSearchChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Message Content
            </label>
            <input
              type="text"
              value={messageSearch || ""}
              onChange={(e) => onMessageSearchChange(e.target.value)}
              placeholder="Search in message content..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-600"
            />
          </div>
        )}

        {participants !== undefined && onParticipantsChange && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Participants
            </label>
            <TagsInput
              value={participants}
              onChange={onParticipantsChange}
              onSearch={onParticipantsSearch}
              getLabel={getParticipantsLabel}
              placeholder="Search and add participants..."
            />
          </div>
        )}
      </div>
    </div>
  );
}
