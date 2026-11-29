import React, { useEffect, useState } from "react";
import { Reicon } from "./ui/reicon";
import { AuthenticatedImage } from "./AuthenticatedImage";
import { cn } from "../utils/cn";
import { avatarPastel } from "../utils/avatarPastel";

interface ProfileAvatarProps {
  src?: string | null;
  name?: string | null;
  className?: string;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  name,
  className,
}) => {
  const [failed, setFailed] = useState(false);
  const label = String(name || "Student").trim();
  const initials = label
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "S";

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const pastel = avatarPastel(label);

  return (
    <div
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold",
        pastel.bg,
        pastel.text,
        className
      )}
      role="img"
      aria-label={`${label} profile picture`}
    >
      {src && !failed ? (
        <AuthenticatedImage
          src={src}
          alt=""
          className="size-full object-cover"
          fallbackClassName="size-full"
          onFail={() => setFailed(true)}
        />
      ) : (
        <span className="inline-flex size-full items-center justify-center">
          {label === "Student" ? <Reicon name="user-round" size={16} /> : initials}
        </span>
      )}
    </div>
  );
};
