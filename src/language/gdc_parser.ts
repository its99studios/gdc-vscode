import { GDCDocument, GDCSourceLine } from "./gdc_document";
import {
	GDCSyntaxRange,
	GDCWaitUnit,
	GDCFileSyntax,
	GDCCharacterSyntax,
	GDCDialogueSyntax,
	GDCInstructionSyntax,
	GDCSaySyntax,
	GDCSpeakerSyntax,
	GDCWaitSyntax,
	GDCEventSyntax,
	GDCChoiceSyntax,
	GDCChoiceOptionSyntax,
	GDCEndSyntax,
	GDCSwitchSyntax
} from "./gdc_syntax";

export type GDCLanguageGeneration = "v1" | "v2";

export interface GDCParserDiagnostic {
	message: string;
	line: number;
	character: number;
}

export class GDCParseResult {
	readonly syntax: GDCFileSyntax;
	readonly diagnostics: GDCParserDiagnostic[];

	constructor(syntax: GDCFileSyntax, diagnostics: GDCParserDiagnostic[]) {
		this.syntax = syntax;
		this.diagnostics = diagnostics;
	}

	get successful(): boolean {
		return this.diagnostics.length === 0;
	}
}

export class GDCParser {
	private lines: GDCSourceLine[] = [];
	private diagnostics: GDCParserDiagnostic[] = [];
	private character: GDCCharacterSyntax | null = null;
	private dialogues: GDCDialogueSyntax[] = [];
	private parents: string[] = [];
	private index = 0;
	private languageGeneration: GDCLanguageGeneration = "v2";

	private static readonly IDENTIFIER_PATTERN = "[A-Za-z_][A-Za-z0-9_]*";
	private static readonly NUMBER_PATTERN = "[0-9]+(?:\\.[0-9]+)?";

	static parse(source: string, languageGeneration: GDCLanguageGeneration = "v2"): GDCParseResult {
		return new GDCParser().parseSource(source, languageGeneration);
	}

	private parseSource(source: string, languageGeneration: GDCLanguageGeneration): GDCParseResult {
		this.languageGeneration = languageGeneration;
		const document = new GDCDocument(source);
		this.lines = document.significantLines;
		this.diagnostics = [];
		this.character = null;
		this.dialogues = [];
		this.parents = [];
		this.index = 0;

		for (const line of this.lines) {
			if (line.hasSpaceIndentation) {
				this.report("Indentation must use tabs, not spaces.", line);
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("extends ")) {
			if (this.languageGeneration === "v1") {
				this.report("'extends' inheritance is only supported in GDC v2 (.gdc2) files.", this.currentLine()!);
				this.index++;
			} else {
				this.parseExtends();
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("character ")) {
			this.parseCharacter();
		} else {
			const line = this.currentLine();
			if (line !== undefined && !line.content.trim().startsWith("dialogue ")) {
				this.report("A file must begin with a character declaration, optionally preceded by 'extends'.", line);
			}
		}

		while (this.index < this.lines.length) {
			const line = this.currentLine();
			if (line === undefined) break;

			if (line.indentationLevel !== 0) {
				this.report("Unexpected indentation at the top level.", line);
				this.index++;
				continue;
			}

			if (line.content.trim().startsWith("dialogue ")) {
				this.parseDialogue();
				continue;
			}

			this.report("Expected a dialogue declaration.", line);
			this.index++;
		}

		return new GDCParseResult(
			new GDCFileSyntax(this.createFileRange(document), this.character, this.dialogues, this.parents),
			this.diagnostics
		);
	}

	private parseExtends(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^extends\\s+(.+)$`));
		if (match === null) {
			this.report("'extends' must be followed by at least one character name.", line);
			this.index++;
			return;
		}

		const names = match[1].split(",");
		for (const rawName of names) {
			const name = rawName.trim();
			if (!new RegExp(`^${GDCParser.IDENTIFIER_PATTERN}$`).test(name)) {
				this.report(`Invalid parent character name '${name}'.`, line);
				continue;
			}
			if (this.parents.includes(name)) {
				this.report(`Parent character '${name}' is listed more than once.`, line);
				continue;
			}
			this.parents.push(name);
		}
		this.index++;
	}

	private parseCharacter(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^character\\s+(${GDCParser.IDENTIFIER_PATTERN})$`));
		if (match === null) {
			this.report("Invalid character declaration.", line);
			this.index++;
			return;
		}

		this.character = new GDCCharacterSyntax(this.createLineRange(line), match[1]);
		if (this.parents.includes(match[1])) {
			this.report(`Character '${match[1]}' cannot extend itself.`, line);
		}
		this.index++;
	}

	private parseDialogue(): void {
		const declaration = this.currentLine();
		if (declaration === undefined) return;

		const content = this.removeComment(declaration.content).trim();
		const dialoguePattern = this.languageGeneration === "v1"
			? `^dialogue\\s+(${GDCParser.IDENTIFIER_PATTERN})\\s*:import { GDCDocument, GDCSourceLine } from "./gdc_document";
import {
	GDCSyntaxRange,
	GDCWaitUnit,
	GDCFileSyntax,
	GDCCharacterSyntax,
	GDCDialogueSyntax,
	GDCInstructionSyntax,
	GDCSaySyntax,
	GDCSpeakerSyntax,
	GDCWaitSyntax,
	GDCEventSyntax,
	GDCChoiceSyntax,
	GDCChoiceOptionSyntax,
	GDCEndSyntax,
	GDCSwitchSyntax
} from "./gdc_syntax";

export type GDCLanguageGeneration = "v1" | "v2";

export interface GDCParserDiagnostic {
	message: string;
	line: number;
	character: number;
}

export class GDCParseResult {
	readonly syntax: GDCFileSyntax;
	readonly diagnostics: GDCParserDiagnostic[];

	constructor(syntax: GDCFileSyntax, diagnostics: GDCParserDiagnostic[]) {
		this.syntax = syntax;
		this.diagnostics = diagnostics;
	}

	get successful(): boolean {
		return this.diagnostics.length === 0;
	}
}

export class GDCParser {
	private lines: GDCSourceLine[] = [];
	private diagnostics: GDCParserDiagnostic[] = [];
	private character: GDCCharacterSyntax | null = null;
	private dialogues: GDCDialogueSyntax[] = [];
	private parents: string[] = [];
	private index = 0;
	private languageGeneration: GDCLanguageGeneration = "v2";

	private static readonly IDENTIFIER_PATTERN = "[A-Za-z_][A-Za-z0-9_]*";
	private static readonly NUMBER_PATTERN = "[0-9]+(?:\\.[0-9]+)?";

	static parse(source: string, languageGeneration: GDCLanguageGeneration = "v2"): GDCParseResult {
		return new GDCParser().parseSource(source, languageGeneration);
	}

	private parseSource(source: string, languageGeneration: GDCLanguageGeneration): GDCParseResult {
		this.languageGeneration = languageGeneration;
		const document = new GDCDocument(source);
		this.lines = document.significantLines;
		this.diagnostics = [];
		this.character = null;
		this.dialogues = [];
		this.parents = [];
		this.index = 0;

		for (const line of this.lines) {
			if (line.hasSpaceIndentation) {
				this.report("Indentation must use tabs, not spaces.", line);
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("extends ")) {
			if (this.languageGeneration === "v1") {
				this.report("'extends' inheritance is only supported in GDC v2 (.gdc2) files.", this.currentLine()!);
				this.index++;
			} else {
				this.parseExtends();
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("character ")) {
			this.parseCharacter();
		} else {
			const line = this.currentLine();
			if (line !== undefined && !line.content.trim().startsWith("dialogue ")) {
				this.report("A file must begin with a character declaration, optionally preceded by 'extends'.", line);
			}
		}

		while (this.index < this.lines.length) {
			const line = this.currentLine();
			if (line === undefined) break;

			if (line.indentationLevel !== 0) {
				this.report("Unexpected indentation at the top level.", line);
				this.index++;
				continue;
			}

			if (line.content.trim().startsWith("dialogue ")) {
				this.parseDialogue();
				continue;
			}

			this.report("Expected a dialogue declaration.", line);
			this.index++;
		}

		return new GDCParseResult(
			new GDCFileSyntax(this.createFileRange(document), this.character, this.dialogues, this.parents),
			this.diagnostics
		);
	}

	private parseExtends(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^extends\\s+(.+)$`));
		if (match === null) {
			this.report("'extends' must be followed by at least one character name.", line);
			this.index++;
			return;
		}

		const names = match[1].split(",");
		for (const rawName of names) {
			const name = rawName.trim();
			if (!new RegExp(`^${GDCParser.IDENTIFIER_PATTERN}$`).test(name)) {
				this.report(`Invalid parent character name '${name}'.`, line);
				continue;
			}
			if (this.parents.includes(name)) {
				this.report(`Parent character '${name}' is listed more than once.`, line);
				continue;
			}
			this.parents.push(name);
		}
		this.index++;
	}

	private parseCharacter(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^character\\s+(${GDCParser.IDENTIFIER_PATTERN})$`));
		if (match === null) {
			this.report("Invalid character declaration.", line);
			this.index++;
			return;
		}

		this.character = new GDCCharacterSyntax(this.createLineRange(line), match[1]);
		if (this.parents.includes(match[1])) {
			this.report(`Character '${match[1]}' cannot extend itself.`, line);
		}
		this.index++;
	}

	private parseDialogue(): void {
		const declaration = this.currentLine();
		if (declaration === undefined) return;

		const content = this.removeComment(declaration.content).trim();
		
			: `^dialogue\\s+(${GDCParser.IDENTIFIER_PATTERN})(?:\\s+as\\s+("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|${GDCParser.IDENTIFIER_PATTERN}))?\\s*:import { GDCDocument, GDCSourceLine } from "./gdc_document";
import {
	GDCSyntaxRange,
	GDCWaitUnit,
	GDCFileSyntax,
	GDCCharacterSyntax,
	GDCDialogueSyntax,
	GDCInstructionSyntax,
	GDCSaySyntax,
	GDCSpeakerSyntax,
	GDCWaitSyntax,
	GDCEventSyntax,
	GDCChoiceSyntax,
	GDCChoiceOptionSyntax,
	GDCEndSyntax,
	GDCSwitchSyntax
} from "./gdc_syntax";

export type GDCLanguageGeneration = "v1" | "v2";

export interface GDCParserDiagnostic {
	message: string;
	line: number;
	character: number;
}

export class GDCParseResult {
	readonly syntax: GDCFileSyntax;
	readonly diagnostics: GDCParserDiagnostic[];

	constructor(syntax: GDCFileSyntax, diagnostics: GDCParserDiagnostic[]) {
		this.syntax = syntax;
		this.diagnostics = diagnostics;
	}

	get successful(): boolean {
		return this.diagnostics.length === 0;
	}
}

export class GDCParser {
	private lines: GDCSourceLine[] = [];
	private diagnostics: GDCParserDiagnostic[] = [];
	private character: GDCCharacterSyntax | null = null;
	private dialogues: GDCDialogueSyntax[] = [];
	private parents: string[] = [];
	private index = 0;
	private languageGeneration: GDCLanguageGeneration = "v2";

	private static readonly IDENTIFIER_PATTERN = "[A-Za-z_][A-Za-z0-9_]*";
	private static readonly NUMBER_PATTERN = "[0-9]+(?:\\.[0-9]+)?";

	static parse(source: string, languageGeneration: GDCLanguageGeneration = "v2"): GDCParseResult {
		return new GDCParser().parseSource(source, languageGeneration);
	}

	private parseSource(source: string, languageGeneration: GDCLanguageGeneration): GDCParseResult {
		this.languageGeneration = languageGeneration;
		const document = new GDCDocument(source);
		this.lines = document.significantLines;
		this.diagnostics = [];
		this.character = null;
		this.dialogues = [];
		this.parents = [];
		this.index = 0;

		for (const line of this.lines) {
			if (line.hasSpaceIndentation) {
				this.report("Indentation must use tabs, not spaces.", line);
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("extends ")) {
			if (this.languageGeneration === "v1") {
				this.report("'extends' inheritance is only supported in GDC v2 (.gdc2) files.", this.currentLine()!);
				this.index++;
			} else {
				this.parseExtends();
			}
		}

		if (this.currentLine()?.indentationLevel === 0 && this.currentLine()?.content.trim().startsWith("character ")) {
			this.parseCharacter();
		} else {
			const line = this.currentLine();
			if (line !== undefined && !line.content.trim().startsWith("dialogue ")) {
				this.report("A file must begin with a character declaration, optionally preceded by 'extends'.", line);
			}
		}

		while (this.index < this.lines.length) {
			const line = this.currentLine();
			if (line === undefined) break;

			if (line.indentationLevel !== 0) {
				this.report("Unexpected indentation at the top level.", line);
				this.index++;
				continue;
			}

			if (line.content.trim().startsWith("dialogue ")) {
				this.parseDialogue();
				continue;
			}

			this.report("Expected a dialogue declaration.", line);
			this.index++;
		}

		return new GDCParseResult(
			new GDCFileSyntax(this.createFileRange(document), this.character, this.dialogues, this.parents),
			this.diagnostics
		);
	}

	private parseExtends(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^extends\\s+(.+)$`));
		if (match === null) {
			this.report("'extends' must be followed by at least one character name.", line);
			this.index++;
			return;
		}

		const names = match[1].split(",");
		for (const rawName of names) {
			const name = rawName.trim();
			if (!new RegExp(`^${GDCParser.IDENTIFIER_PATTERN}$`).test(name)) {
				this.report(`Invalid parent character name '${name}'.`, line);
				continue;
			}
			if (this.parents.includes(name)) {
				this.report(`Parent character '${name}' is listed more than once.`, line);
				continue;
			}
			this.parents.push(name);
		}
		this.index++;
	}

	private parseCharacter(): void {
		const line = this.currentLine();
		if (line === undefined) return;

		const content = this.removeComment(line.content).trim();
		const match = content.match(new RegExp(`^character\\s+(${GDCParser.IDENTIFIER_PATTERN})$`));
		if (match === null) {
			this.report("Invalid character declaration.", line);
			this.index++;
			return;
		}

		this.character = new GDCCharacterSyntax(this.createLineRange(line), match[1]);
		if (this.parents.includes(match[1])) {
			this.report(`Character '${match[1]}' cannot extend itself.`, line);
		}
		this.index++;
	}

	private parseDialogue(): void {
		const declaration = this.currentLine();
		if (declaration === undefined) return;

		const content = this.removeComment(declaration.content).trim();
		;
		const match = content.match(new RegExp(dialoguePattern));
		if (match === null) {
			if (this.languageGeneration === "v1" && /^dialogue\\s+.+\\s+as\\s+.+:$/.test(content)) {
				this.report("Dialogue speaker overrides using 'as' are only supported in GDC v2 (.gdc2) files.", declaration);
			} else {
				this.report("Invalid dialogue declaration.", declaration);
			}
			this.index++;
			return;
		}

		const identifier = match[1];
		const speakerOverride = match[2] === undefined
			? null
			: this.parseSpeakerName(match[2], declaration);
		if (this.dialogues.some(dialogue => dialogue.identifier === identifier)) {
			this.report(`Duplicate dialogue '${identifier}'.`, declaration);
		}

		this.index++;
		const instructions = this.parseInstructionBlock(1, false);
		const topLevelEnd = instructions.findIndex(instruction => instruction instanceof GDCEndSyntax);
		if (topLevelEnd < 0) {
			this.report(`Dialogue '${identifier}' is missing its 'end' instruction.`, declaration);
		} else if (topLevelEnd !== instructions.length - 1) {
			const endLine = this.lines.find(line => line.number === instructions[topLevelEnd].range.start.line) ?? declaration;
			this.report("'end' must be the final instruction in a dialogue.", endLine);
		}

		this.dialogues.push(new GDCDialogueSyntax(
			this.createRangeFromLines(declaration, this.previousLine() ?? declaration),
			identifier,
			instructions,
			speakerOverride
		));
	}

	private parseInstructionBlock(expectedIndentation: number, nestedEnd: boolean): GDCInstructionSyntax[] {
		const instructions: GDCInstructionSyntax[] = [];

		while (this.index < this.lines.length) {
			const line = this.currentLine();
			if (line === undefined || line.indentationLevel < expectedIndentation) break;
			if (line.indentationLevel > expectedIndentation) {
				this.report("Unexpected indentation.", line);
				this.index++;
				continue;
			}

			const instruction = this.parseInstruction(expectedIndentation, instructions, nestedEnd);
			if (instruction !== null) instructions.push(instruction);
			if (instruction instanceof GDCEndSyntax && !nestedEnd) break;
		}

		return instructions;
	}

	private parseInstruction(
		indentation: number,
		instructions: GDCInstructionSyntax[],
		nestedEnd: boolean
	): GDCInstructionSyntax | null {
		const line = this.currentLine();
		if (line === undefined) return null;
		const content = this.removeComment(line.content).trim();

		if (content === "end") {
			this.index++;
			if (!nestedEnd && this.index < this.lines.length) {
				const nextLine = this.currentLine();
				if (nextLine !== undefined && nextLine.indentationLevel >= indentation) {
					this.report("'end' must be the final instruction in a dialogue.", line);
				}
			}
			return new GDCEndSyntax(this.createLineRange(line));
		}

		if (content === "choice:") return this.parseChoice(indentation, line);

		const inlineSpeaker = content.match(new RegExp(
			`^speaker\\s+(${GDCParser.IDENTIFIER_PATTERN})\\s+say\\s+(.+)$`
		));
		if (inlineSpeaker !== null) {
			const text = this.parseString(inlineSpeaker[2], line);
			this.index++;
			return text === null ? null : new GDCSaySyntax(this.createLineRange(line), text, inlineSpeaker[1]);
		}

		const persistentSpeaker = content.match(new RegExp(
			`^speaker\\s+(${GDCParser.IDENTIFIER_PATTERN})$`
		));
		if (persistentSpeaker !== null) {
			this.index++;
			return new GDCSpeakerSyntax(this.createLineRange(line), persistentSpeaker[1]);
		}

		if (content.startsWith("say ")) {
			const text = this.parseString(content.slice(4), line);
			this.index++;
			return text === null ? null : new GDCSaySyntax(this.createLineRange(line), text);
		}

		const wait = content.match(new RegExp(
			`^wait\\s+(${GDCParser.NUMBER_PATTERN})(?:\\s*(pf|f|[A-Za-z_][A-Za-z0-9_]*))?$`
		));
		if (wait !== null) {
			this.index++;
			const unit = this.parseWaitUnit(wait[2], line, "wait");
			const duration = Number(wait[1]);
			if (unit === null || !this.validateDuration(duration, unit, line, "Wait")) return null;
			return new GDCWaitSyntax(this.createLineRange(line), duration, unit);
		}

		const autoAdvance = content.match(new RegExp(
			`^autoadvance\\s+(${GDCParser.NUMBER_PATTERN})(?:\\s*(pf|f|[A-Za-z_][A-Za-z0-9_]*))?$`
		));
		if (autoAdvance !== null) {
			this.index++;
			const previous = instructions[instructions.length - 1];
			if (!(previous instanceof GDCSaySyntax) || previous.autoAdvance !== null) {
				this.report("'autoadvance' must immediately follow a 'say' instruction and may only be specified once.", line);
				return null;
			}
			const unit = this.parseWaitUnit(autoAdvance[2], line, "autoadvance");
			const duration = Number(autoAdvance[1]);
			if (unit === null || !this.validateDuration(duration, unit, line, "Autoadvance")) return null;
			const previousLine = this.lines.find(sourceLine => sourceLine.number === previous.range.start.line) ?? line;
			instructions[instructions.length - 1] = new GDCSaySyntax(
				this.createRangeFromLines(previousLine, line),
				previous.text,
				previous.speakerOverride,
				duration,
				unit
			);
			return null;
		}

		const event = content.match(new RegExp(`^event\\s+(${GDCParser.IDENTIFIER_PATTERN})$`));
		if (event !== null) {
			this.index++;
			return new GDCEventSyntax(this.createLineRange(line), event[1]);
		}

		const switchDialogue = content.match(new RegExp(`^switch\\s+(${GDCParser.IDENTIFIER_PATTERN})$`));
		if (switchDialogue !== null) {
			this.index++;
			return new GDCSwitchSyntax(this.createLineRange(line), switchDialogue[1]);
		}

		this.report(`Unknown instruction '${content}'.`, line);
		this.index++;
		return null;
	}

	private parseChoice(indentation: number, choiceLine: GDCSourceLine): GDCChoiceSyntax {
		this.index++;
		const options: GDCChoiceOptionSyntax[] = [];

		while (this.index < this.lines.length) {
			const line = this.currentLine();
			if (line === undefined || line.indentationLevel <= indentation) break;
			const optionIndentation = indentation + 1;
			if (line.indentationLevel !== optionIndentation) {
				this.report("Choice options must be indented one level beneath 'choice:'.", line);
				this.index++;
				continue;
			}

			const label = this.parseChoiceLabel(line);
			if (label === null) {
				this.index++;
				continue;
			}

			this.index++;
			const instructions = this.parseInstructionBlock(optionIndentation + 1, true);
			options.push(new GDCChoiceOptionSyntax(
				this.createRangeFromLines(line, this.previousLine() ?? line),
				label,
				instructions
			));
		}

		return new GDCChoiceSyntax(
			this.createRangeFromLines(choiceLine, this.previousLine() ?? choiceLine),
			options
		);
	}

	private parseChoiceLabel(line: GDCSourceLine): string | null {
		const content = this.removeComment(line.content).trim();
		const match = content.match(/^("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*:\s*$/);
		if (match === null) {
			this.report("Expected a quoted choice option followed by ':'.", line);
			return null;
		}
		return this.unquote(match[1]);
	}

	private parseSpeakerName(value: string, line: GDCSourceLine): string | null {
		if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) return value;
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
			const result = this.unquote(value);
			if (result.trim().length > 0) return result;
		}
		this.report("Expected a speaker identifier or quoted speaker name after 'as'.", line);
		return null;
	}

	private parseWaitUnit(suffix: string | undefined, line: GDCSourceLine, instruction: string): GDCWaitUnit | null {
		if (suffix === undefined) return "seconds";
		if (this.languageGeneration === "v1" && (suffix === "f" || suffix === "pf")) {
			this.report("Frame-based durations are only supported in GDC v2 (.gdc2) files.", line);
			return null;
		}
		if (suffix === "f") return "frames";
		if (suffix === "pf") return "physics_frames";
		this.report(`Supported ${instruction} suffixes are 'f' for process frames and 'pf' for physics frames.`, line);
		return null;
	}

	private validateDuration(duration: number, unit: GDCWaitUnit, line: GDCSourceLine, instruction: string): boolean {
		if (!Number.isFinite(duration) || duration < 0) {
			this.report(`${instruction} duration must be a finite, non-negative number.`, line);
			return false;
		}
		if (unit !== "seconds" && (!Number.isInteger(duration) || duration > 4294967295)) {
			this.report(`${instruction} frame duration must be a whole number within the uint range.`, line);
			return false;
		}
		return true;
	}

	private parseString(value: string, line: GDCSourceLine): string | null {
		const match = value.trim().match(/^("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/);
		if (match === null) {
			this.report("Expected a quoted string.", line);
			return null;
		}
		return this.unquote(match[1]);
	}

	private unquote(value: string): string {
		return value.slice(1, -1).replace(/\\(\\|"|'|n|r|t)/g, (_match, escaped: string) => {
			switch (escaped) {
				case "n": return "\n";
				case "r": return "\r";
				case "t": return "\t";
				default: return escaped;
			}
		});
	}

	private removeComment(content: string): string {
		let quote: string | null = null;
		let escaped = false;
		for (let i = 0; i < content.length; i++) {
			const character = content[i];
			if (escaped) { escaped = false; continue; }
			if (character === "\\" && quote !== null) { escaped = true; continue; }
			if ((character === '"' || character === "'") && quote === null) { quote = character; continue; }
			if (character === quote) { quote = null; continue; }
			if (character === "#" && quote === null) return content.slice(0, i);
		}
		return content;
	}

	private currentLine(): GDCSourceLine | undefined { return this.lines[this.index]; }
	private previousLine(): GDCSourceLine | undefined { return this.lines[this.index - 1]; }

	private createLineRange(line: GDCSourceLine): GDCSyntaxRange {
		return {
			start: { line: line.number, character: 0 },
			end: { line: line.number, character: line.text.length }
		};
	}

	private createRangeFromLines(start: GDCSourceLine, end: GDCSourceLine): GDCSyntaxRange {
		return {
			start: { line: start.number, character: 0 },
			end: { line: end.number, character: end.text.length }
		};
	}

	private createFileRange(document: GDCDocument): GDCSyntaxRange {
		const lastLine = document.lines[Math.max(0, document.lineCount - 1)];
		return {
			start: { line: 0, character: 0 },
			end: { line: lastLine?.number ?? 0, character: lastLine?.text.length ?? 0 }
		};
	}

	private report(message: string, line: GDCSourceLine): void {
		this.diagnostics.push({
			message,
			line: line.number,
			character: line.indentation.length
		});
	}
}
