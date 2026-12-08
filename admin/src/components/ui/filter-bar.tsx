import { Search, X } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "./button";
import { Input } from "./input";
import { Select } from "./select";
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

/** A filter is a quiet label above a standard control. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  );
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
  searchPlaceholder = "Ara...",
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
    <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
          <Input
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClearFilters} title="Filtreleri temizle">
            <X className="size-4" />
            Temizle
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isActive !== undefined && onIsActiveChange && (
          <Field label="Durum">
            <Select
              value={String(isActive)}
              onChange={(e) => {
                const val = e.target.value;
                onIsActiveChange(val === "all" ? "all" : val === "true");
              }}
            >
              <option value="all">Tümü</option>
              <option value="true">Aktif</option>
              <option value="false">Pasif</option>
            </Select>
          </Field>
        )}

        {availableRoles && availableRoles.length > 0 && (
          <Field label="Rol">
            <Select value={role || ""} onChange={(e) => onRoleChange?.(e.target.value)}>
              <option value="">Tüm roller</option>
              {availableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {availableCategories && availableCategories.length > 0 && (
          <Field label="Kategori">
            <Select value={category || ""} onChange={(e) => onCategoryChange?.(e.target.value)}>
              <option value="">Tüm kategoriler</option>
              {availableCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {availablePlatforms && availablePlatforms.length > 0 && (
          <Field label="Platform">
            <Select value={platform || ""} onChange={(e) => onPlatformChange?.(e.target.value)}>
              <option value="">Tüm platformlar</option>
              {availablePlatforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {availableProviders && availableProviders.length > 0 && (
          <Field label="Sağlayıcı">
            <Select value={provider || ""} onChange={(e) => onProviderChange?.(e.target.value)}>
              <option value="">Tüm sağlayıcılar</option>
              {availableProviders.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {type !== undefined && onTypeChange && (
          <Field label="Tür">
            <Select value={type || ""} onChange={(e) => onTypeChange(e.target.value)}>
              <option value="">Tüm türler</option>
              {availableTypes?.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {user !== undefined && onUserChange && (
          <Field label="Kullanıcı">
            {onUserSearch ? (
              <TagsInput
                value={user ? [user] : []}
                onChange={(users) => onUserChange(users.length > 0 ? users[0] : "")}
                onSearch={onUserSearch}
                getLabel={getUserLabel}
                placeholder="Kullanıcı ara ve seç..."
              />
            ) : (
              <Input
                value={user || ""}
                onChange={(e) => onUserChange(e.target.value)}
                placeholder="Kullanıcı kimliğini girin..."
              />
            )}
          </Field>
        )}

        {question !== undefined && onQuestionChange && (
          <Field label="Soru">
            {onQuestionSearch ? (
              <TagsInput
                value={question ? [question] : []}
                onChange={(qs) => onQuestionChange(qs.length > 0 ? qs[0] : "")}
                onSearch={onQuestionSearch}
                getLabel={getQuestionLabel}
                placeholder="Soru ara ve seç..."
              />
            ) : (
              <Input
                value={question || ""}
                onChange={(e) => onQuestionChange(e.target.value)}
                placeholder="Soru kimliğini girin..."
              />
            )}
          </Field>
        )}

        {messageSearch !== undefined && onMessageSearchChange && (
          <Field label="Mesaj içeriği">
            <Input
              value={messageSearch || ""}
              onChange={(e) => onMessageSearchChange(e.target.value)}
              placeholder="Mesaj içeriğinde ara..."
            />
          </Field>
        )}

        {participants !== undefined && onParticipantsChange && (
          <Field label="Katılımcılar">
            <TagsInput
              value={participants}
              onChange={onParticipantsChange}
              onSearch={onParticipantsSearch}
              getLabel={getParticipantsLabel}
              placeholder="Katılımcı ara ve ekle..."
            />
          </Field>
        )}
      </div>
    </div>
  );
}
