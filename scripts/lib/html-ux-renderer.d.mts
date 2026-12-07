export function renderAutonomousFichaHtml(input: {
  rootDir: string;
  tool: { id: string; name: string; cat: number; href: string; description?: string; evidence?: string; origin?: string };
  category: { numero: number; slug: string; nombre: string; href: string };
  atdsResult: unknown;
  atdsSummary: unknown;
  targetRel: string;
  generatedDate?: string;
}): string;
