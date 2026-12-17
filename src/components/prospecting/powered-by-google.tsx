/**
 * Mandatory Google Places attribution component (docs/business-rules.md).
 */
export function PoweredByGoogle({ className = '' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 text-xs text-muted-foreground ${className}`}
      aria-label="Powered by Google"
    >
      <span>Powered by</span>
      <span className="font-semibold tracking-tight">
        <span className="text-[#4285F4]">G</span>
        <span className="text-[#EA4335]">o</span>
        <span className="text-[#FBBC05]">o</span>
        <span className="text-[#4285F4]">g</span>
        <span className="text-[#34A853]">l</span>
        <span className="text-[#EA4335]">e</span>
      </span>
    </div>
  );
}
