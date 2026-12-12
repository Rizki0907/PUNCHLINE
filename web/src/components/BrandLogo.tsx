export function BrandLogo({
  size = "header",
  variant = "auto",
}: {
  size?: "header" | "footer" | "hero";
  variant?: "auto" | "light" | "dark";
}) {
  const sizeClass =
    size === "footer"
      ? "brand-logo-footer"
      : size === "hero"
        ? "brand-logo-hero"
        : "brand-logo-header";

  if (variant === "light") {
    return (
      <img
        src="/brand/punchline-logo-light.webp?v=2"
        alt="PUNCHLINE"
        width={980}
        height={186}
        className={`brand-logo-img ${sizeClass}`}
        decoding="async"
      />
    );
  }

  if (variant === "dark") {
    return (
      <img
        src="/brand/punchline-logo-dark.webp?v=2"
        alt="PUNCHLINE"
        width={987}
        height={192}
        className={`brand-logo-img ${sizeClass}`}
        decoding="async"
      />
    );
  }

  return (
    <span className="brand-logo-pair">
      <img
        src="/brand/punchline-logo-light.webp?v=2"
        alt="PUNCHLINE"
        width={980}
        height={186}
        className={`brand-logo-img brand-logo-light ${sizeClass}`}
        decoding="async"
      />
      <img
        src="/brand/punchline-logo-dark.webp?v=2"
        alt="PUNCHLINE"
        width={987}
        height={192}
        className={`brand-logo-img brand-logo-dark ${sizeClass}`}
        decoding="async"
      />
    </span>
  );
}
