import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function getInitials(name: string, email: string): string {
  const base = name?.trim() || email?.trim() || "?";
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Deterministic color from string (user id) — uses navy/gold/teal/burgundy
// palette for on-brand feel
const AVATAR_GRADIENTS = [
  "bg-navy-gradient text-navy-foreground",
  "bg-gold-gradient text-gold-foreground",
  "from-teal-500 to-cyan-700 text-white bg-gradient-to-br",
  "from-rose-600 to-pink-800 text-white bg-gradient-to-br",
  "from-emerald-600 to-green-800 text-white bg-gradient-to-br",
  "from-amber-600 to-orange-800 text-white bg-gradient-to-br",
  "from-violet-600 to-purple-800 text-white bg-gradient-to-br",
  "from-sky-700 to-blue-900 text-white bg-gradient-to-br",
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

interface UserAvatarProps {
  id?: string;
  name?: string;
  email?: string;
  avatarUrl?: string | null;
  className?: string;
}

/**
 * Avatar with initials fallback. Uses a deterministic color
 * derived from user id (or email) so each user always gets the
 * same colored background — no external image needed.
 */
export function UserAvatar({
  id,
  name,
  email,
  avatarUrl,
  className,
}: UserAvatarProps) {
  const initials = getInitials(name || "", email || "");
  const seed = (id || email || name || "?") as string;
  const idx = hashStr(seed) % AVATAR_GRADIENTS.length;
  const fallbackClass = AVATAR_GRADIENTS[idx];

  return (
    <Avatar className={cn("size-9", className)}>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt={name || "avatar"} /> : null}
      <AvatarFallback
        className={cn("text-xs font-semibold", fallbackClass)}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
