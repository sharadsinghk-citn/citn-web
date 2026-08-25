import { cn } from "@/lib/utils";

export default function SectionHeading({
  eyebrow,
  title,
  highlight,
  description,
  align = "center",
  className,
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  description?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl text-left",
        className
      )}
    >
      {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
      <h2 className="display-title">
        {title}
        {highlight ? <span className="text-neutral-950"> {highlight}</span> : null}
      </h2>
      {description ? (
        <p className={cn("muted-copy mt-4", align === "center" && "mx-auto")}>
          {description}
        </p>
      ) : null}
    </div>
  );
}
