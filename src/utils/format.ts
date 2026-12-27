const faFormatter = new Intl.NumberFormat('fa-IR');

export function formatFaNumber(value: number): string {
  return faFormatter.format(value);
}
