import { business } from "@/lib/business";

export function BusinessDetails() {
  return (
    <dl className="mt-8 flex flex-col gap-5 text-sm leading-6">
      {(
        [
          ["Company name", business.companyName],
          ["Business address", business.address],
          ["Support email", business.supportEmail],
        ] as const
      ).map(([term, value]) => (
        <div key={term}>
          <dt className="font-medium text-foreground">{term}</dt>
          <dd className="break-words text-muted-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
