export interface PilotFicha {
  footerNote: string;
  descriptionFromMetadata?: boolean;
  sections(meta: Record<string, unknown>): string[];
}
export declare const FICHAS: Readonly<Record<string, PilotFicha>>;
export declare const SCANNER_INDEX: {
  file: string;
  introHtml: string;
  introDetailsHtml: string;
  footerNote: string;
  provenanceFile: string;
};
