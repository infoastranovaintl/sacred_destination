import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 500 500"
      className={cn("size-8 shrink-0 sm:size-[2.4rem]", className)}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="skyClip">
          <path d="M 60 306 A 196 196 0 1 1 440 306 Z" />
        </clipPath>
        <clipPath id="archClip">
          <rect x="0" y="0" width="500" height="316" />
        </clipPath>
      </defs>

      <circle cx="250" cy="250" r="242" fill="#634C32" />

      <circle cx="250" cy="250" r="206" fill="none" stroke="#E5BE8A" strokeWidth="5.5" clipPath="url(#archClip)" />

      <path d="M 60 306 A 196 196 0 1 1 440 306 Z" fill="#E7BE8A" />

      <g clipPath="url(#skyClip)">
        <circle cx="250" cy="182" r="84" fill="#F38B1C" stroke="#FFF8EB" strokeWidth="3.5" />

        <path
          d="M 45 310
             L 105 245
             L 138 228
             L 162 204
             L 182 222
             L 206 192
             L 225 162
             L 246 130
             L 262 146
             L 285 170
             L 312 194
             L 335 168
             L 354 162
             L 378 185
             L 415 218
             L 455 268
             L 455 310 Z"
          fill="#1E2538"
        />

        <path d="M 246 130 L 262 146 L 285 170 L 312 194 L 298 202 L 265 168 L 252 162 L 245 148 Z" fill="#FFFFFF" />
        <path d="M 246 130 L 236 158 L 248 164 L 254 185 L 268 192 L 258 170 L 248 152 Z" fill="#E2E8F0" />
        <path d="M 218 172 L 232 164 L 228 192 L 240 212 L 222 198 Z" fill="#FFFFFF" />
        <path d="M 205 218 L 238 242 L 258 262 L 230 250 L 208 232 Z" fill="#FFFFFF" />
        <path d="M 225 225 L 242 252 L 222 246 Z" fill="#E2E8F0" />
        <path d="M 185 206 L 198 228 L 210 210 L 196 248 L 182 225 Z" fill="#FFFFFF" />
        <path d="M 162 204 L 182 222 L 172 238 L 160 220 Z" fill="#FFFFFF" />
        <path d="M 155 236 L 178 274 L 164 282 L 146 250 Z" fill="#FFFFFF" />
        <path d="M 354 162 L 378 185 L 415 218 L 435 245 L 398 214 L 368 188 Z" fill="#FFFFFF" />
        <path d="M 335 168 L 354 162 L 348 182 L 328 194 Z" fill="#E2E8F0" />
        <path d="M 342 215 L 372 238 L 352 244 L 332 226 Z" fill="#FFFFFF" />

        <g>
          <rect x="78" y="274" width="26" height="32" fill="#3F4C8C" transform="rotate(-4 91 290)" />
          <rect x="108" y="274" width="26" height="32" fill="#E8D8D8" transform="rotate(-2 121 290)" />
          <rect x="138" y="273" width="26" height="32" fill="#C9242B" transform="rotate(0 151 289)" />
          <rect x="168" y="270" width="26" height="32" fill="#1B7A43" transform="rotate(-6 181 286)" />
          <rect x="198" y="264" width="26" height="32" fill="#F2D024" transform="rotate(-12 211 280)" />
          <rect x="228" y="253" width="26" height="32" fill="#3F4C8C" transform="rotate(-20 241 269)" />
          <rect x="256" y="240" width="26" height="32" fill="#EBC5C5" transform="rotate(-26 269 256)" />
          <rect x="282" y="224" width="26" height="32" fill="#C9242B" transform="rotate(-32 295 240)" />
          <rect x="306" y="206" width="26" height="32" fill="#1B7A43" transform="rotate(-38 319 222)" />
          <rect x="328" y="186" width="26" height="32" fill="#D99E2B" transform="rotate(-44 341 202)" />
        </g>

        <rect x="45" y="302" width="410" height="10" fill="#1E2538" />
      </g>

      <text
        x="250"
        y="352"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="33"
        fontWeight="500"
        letterSpacing="1.2"
        fill="#EBD7B7"
      >
        SACRED DESTINATION
      </text>

      <line x1="68" y1="376" x2="122" y2="376" stroke="#D6B88E" strokeWidth="1.5" />
      <text
        x="250"
        y="380"
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="11.5"
        fontWeight="600"
        letterSpacing="5.5"
        fill="#D6B88E"
      >
        TRAVELS &amp; TOURS
      </text>
      <line x1="378" y1="376" x2="432" y2="376" stroke="#D6B88E" strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({
  href = "/",
  inverted = false,
  className,
  showTagline = false,
  onClick,
}: {
  href?: string;
  inverted?: boolean;
  className?: string;
  showTagline?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="Sacred Destination — home"
      className={cn(
        "inline-flex shrink-0 items-center gap-2.5 rounded-field outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className={cn("text-[1.05rem] font-bold tracking-tight", inverted ? "text-on-image" : "text-foreground")}>
          Sacred<span className={cn("font-medium", inverted ? "text-on-image/80" : "text-foreground-muted")}> Destination</span>
        </span>
        {showTagline ? (
          <span className={cn("mt-1 text-[0.62rem] font-medium uppercase tracking-[0.18em]", inverted ? "text-on-image-muted" : "text-foreground-subtle")}>
            Travel atelier
          </span>
        ) : null}
      </span>
    </Link>
  );
}
