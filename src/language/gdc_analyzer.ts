import { GDCParser } from "./gdc_parser";
import { GDCV1Parser } from "./gdc_v1_parser";
import { GDCLanguageGeneration } from "./gdc_language_generation";
import {
	GDCFileSyntax,
	GDCDialogueSyntax,
	GDCChoiceSyntax,
	GDCSaySyntax,
	GDCWaitSyntax,
	GDCEndSyntax
} from "./gdc_syntax";
import { GDCDiagnostic } from "./gdc_diagnostic";

export class GDCAnalyzer {
	static analyze(source: string, languageGeneration: GDCLanguageGeneration = "v2"): GDCDiagnostic[] {
		const result = languageGeneration === "v1" ? GDCV1Parser.parse(source) : GDCParser.parse(source);
		const diagnostics: GDCDiagnostic[] = result.diagnostics.map(diagnostic => ({
			message: diagnostic.message,
			severity: "error" as const,
			start: { line: diagnostic.line, character: diagnostic.character },
			end: { line: diagnostic.line, character: diagnostic.character + 1 }
		}));
		this.analyzeFile(result.syntax, diagnostics);
		return diagnostics;
	}

	private static analyzeFile(file: GDCFileSyntax, diagnostics: GDCDiagnostic[]): void {
		if (file.dialogues.length > 0 && file.character === null) {
			this.addDiagnostic(diagnostics, "A character declaration is required when a file contains dialogues.", file.dialogues[0], "error");
		}

		const parents = new Set<string>();
		for (const parent of file.parents) {
			if (parents.has(parent)) {
				this.addDiagnostic(diagnostics, `Parent character '${parent}' is listed more than once.`, file, "error");
			}
			parents.add(parent);
		}

		const identifiers = new Set<string>();
		for (const dialogue of file.dialogues) {
			if (identifiers.has(dialogue.identifier)) {
				this.addDiagnostic(diagnostics, `Duplicate dialogue identifier '${dialogue.identifier}'.`, dialogue, "error");
			}
			identifiers.add(dialogue.identifier);
			this.analyzeDialogue(dialogue, diagnostics);
		}
	}

	private static analyzeDialogue(dialogue: GDCDialogueSyntax, diagnostics: GDCDiagnostic[]): void {
		const meaningful = dialogue.instructions.filter(instruction => !(instruction instanceof GDCEndSyntax));
		if (meaningful.length === 0) {
			this.addDiagnostic(diagnostics, `Dialogue '${dialogue.identifier}' contains no instructions.`, dialogue, "warning");
		}
		this.analyzeInstructions(dialogue.instructions, diagnostics);
	}

	private static analyzeInstructions(instructions: GDCDialogueSyntax["instructions"], diagnostics: GDCDiagnostic[]): void {
		for (const instruction of instructions) {
			if (instruction instanceof GDCChoiceSyntax) this.analyzeChoice(instruction, diagnostics);
			if (instruction instanceof GDCSaySyntax && instruction.autoAdvance !== null && instruction.autoAdvance <= 0 && instruction.autoAdvanceUnit === "seconds") {
				this.addDiagnostic(diagnostics, "Autoadvance duration in seconds must be greater than zero.", instruction, "error");
			}
			if (instruction instanceof GDCWaitSyntax && instruction.duration < 0) {
				this.addDiagnostic(diagnostics, "Wait duration cannot be negative.", instruction, "error");
			}
		}
	}

	private static analyzeChoice(choice: GDCChoiceSyntax, diagnostics: GDCDiagnostic[]): void {
		if (choice.options.length === 0) {
			this.addDiagnostic(diagnostics, "A choice must contain at least one option.", choice, "error");
			return;
		}

		const labels = new Set<string>();
		for (const option of choice.options) {
			if (labels.has(option.text)) this.addDiagnostic(diagnostics, `Duplicate choice option '${option.text}'.`, option, "warning");
			labels.add(option.text);
			if (option.instructions.length === 0) this.addDiagnostic(diagnostics, `Choice option '${option.text}' contains no instructions.`, option, "warning");
			this.analyzeInstructions(option.instructions, diagnostics);
		}
	}

	private static addDiagnostic(
		diagnostics: GDCDiagnostic[],
		message: string,
		node: { range: { start: { line: number; character: number }; end: { line: number; character: number } } },
		severity: "error" | "warning" | "information" | "hint"
	): void {
		diagnostics.push({ message, severity, start: node.range.start, end: node.range.end });
	}
}
