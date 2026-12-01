// Splits SRD descriptions into titled rules.

export interface Rule {
  title: string;
  text: string;
}

// "**Speed 0.** Your Speed is 0." -> { title: "Speed 0", text: "Your Speed is 0." }
const rulePattern = /^\*\*(.+?)\.\*\*\s*(.*)$/;

// Lines before the first titled rule are an introduction ("You gain the following benefits.")
// and are dropped. A description without any titled rule becomes one rule named `fallbackTitle`.
export function parseRules(description: string, fallbackTitle: string): Rule[] {
  const lines = description
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.some((l) => rulePattern.test(l))) {
    return [{ title: fallbackTitle, text: lines.join(' ') }];
  }

  const rules: Rule[] = [];
  for (const line of lines) {
    const match = rulePattern.exec(line);
    if (match) {
      const [, title, text] = match;
      // The source repeats some paragraphs (Petrified): keep each rule once
      if (!rules.some((r) => r.title === title && r.text === text)) rules.push({ title, text });
    } else if (rules.length > 0) {
      // Broken bold markers (Unconscious): the line continues the previous rule
      rules[rules.length - 1].text += ' ' + line.replace(/\*\*/g, '').trim();
    }
  }
  return rules;
}
