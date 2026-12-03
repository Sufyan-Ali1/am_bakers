export function safeDestination(value: string | null) {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !/[\x00-\x20]/.test(value)
    ? value
    : "/account";
}
/** Interpret an explicitly chosen wall time in the business zone, rejecting DST gaps. */
export function localToUtc(value: string, zone: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))
    throw new Error("Choose a valid date and time.");
  const target = Date.parse(value + ":00Z");
  let result = target;
  const f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let i = 0; i < 4; i++) {
    const rendered = f.format(new Date(result)).replace(" ", "T");
    const offset = Date.parse(rendered + ":00Z") - target;
    if (!offset) break;
    result -= offset;
  }
  if (f.format(new Date(result)).replace(" ", "T") !== value)
    throw new Error(
      "This local time does not exist in the business timezone. Choose another time.",
    );
  return new Date(result).toISOString();
}
