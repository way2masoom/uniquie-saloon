import type { Audience } from "../collections";
export function GenderIcon({
  audience,
  size = 17,
}: {
  audience: Audience;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {audience === "boys" ? (
        <>
          <circle cx="9" cy="15" r="6" />
          <path d="m13.3 10.7 7-7M15 3h6v6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="8" r="5.5" />
          <path d="M12 13.5V22m-4-4h8" />
        </>
      )}
    </svg>
  );
}
