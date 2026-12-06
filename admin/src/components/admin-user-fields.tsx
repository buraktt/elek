import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PermissionDefinition, RoleDefinition } from "@/lib/api/permissions";

function CheckboxRow({
  checked,
  disabled,
  onToggle,
  title,
  description,
  badge,
}: {
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  title: string;
  description?: string;
  badge?: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors",
        checked ? "bg-accent-soft" : "bg-surface hover:bg-surface-muted",
        disabled && "cursor-not-allowed opacity-60 hover:bg-surface",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onToggle}
        className="mt-0.5 size-4 accent-accent"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-medium text-ink">
          {title}
          {badge !== undefined && <Badge>{badge}</Badge>}
        </span>
        {description !== undefined && (
          <span className="mt-0.5 block text-xs text-ink-soft">{description}</span>
        )}
      </span>
    </label>
  );
}

/** One checkbox per role of the catalog. */
export function RoleCheckboxes({
  roles,
  selected,
  onChange,
  disabled = false,
}: {
  roles: RoleDefinition[];
  selected: string[];
  onChange: (roles: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (key: string) => {
    onChange(selected.includes(key) ? selected.filter((role) => role !== key) : [...selected, key]);
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {roles.map((role) => (
        <CheckboxRow
          key={role.key}
          checked={selected.includes(role.key)}
          disabled={disabled}
          onToggle={() => toggle(role.key)}
          title={role.label}
          description={`${role.key} — ${role.description}`}
        />
      ))}
    </div>
  );
}

/**
 * One checkbox per permission, grouped by resource. `grantedByRoles` marks the
 * permissions the selected roles already grant, so the list shows what the
 * extra grants add.
 */
export function PermissionCheckboxes({
  permissions,
  selected,
  grantedByRoles,
  onChange,
  disabled = false,
}: {
  permissions: PermissionDefinition[];
  selected: string[];
  grantedByRoles: string[];
  onChange: (permissions: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (key: string) => {
    onChange(
      selected.includes(key)
        ? selected.filter((permission) => permission !== key)
        : [...selected, key],
    );
  };

  const groups = new Map<string, PermissionDefinition[]>();
  for (const permission of permissions) {
    groups.set(permission.group, [...(groups.get(permission.group) ?? []), permission]);
  }

  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([group, entries]) => (
        <div key={group} className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">{group}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {entries.map((permission) => (
              <CheckboxRow
                key={permission.key}
                checked={
                  selected.includes(permission.key) || grantedByRoles.includes(permission.key)
                }
                disabled={disabled || grantedByRoles.includes(permission.key)}
                onToggle={() => toggle(permission.key)}
                title={permission.label}
                description={`${permission.key} — ${permission.description}`}
                badge={
                  grantedByRoles.includes(permission.key)
                    ? "from role"
                    : selected.includes(permission.key)
                      ? "granted"
                      : undefined
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
