export function Logo({ size = 28, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <path d="M17 44V22l15 13 15-13v22" fill="none" stroke="#1f3d33" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {withText && <span className="font-serif text-[19px] font-medium tracking-tight">Mentora</span>}
    </div>
  );
}
