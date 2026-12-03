/** "Ana Silva" and "Silva, Ana" both give "Ana". Company directories often use the second form. */
export function firstName(fullName: string) {
  const [last, first] = fullName.split(",");
  return (first?.trim() || last).trim().split(/\s+/)[0] || "there";
}
