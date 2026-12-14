export interface GDCSyntaxPosition {
	line: number;
	character: number;
}

export interface GDCSyntaxRange {
	start: GDCSyntaxPosition;
	end: GDCSyntaxPosition;
}

export type GDCWaitUnit = "seconds" | "frames" | "physics_frames";

export abstract class GDCSyntaxNode {
	readonly range: GDCSyntaxRange;

	constructor(range: GDCSyntaxRange) {
		this.range = range;
	}
}

export class GDCFileSyntax extends GDCSyntaxNode {
	readonly character: GDCCharacterSyntax | null;
	readonly parents: string[];
	readonly dialogues: GDCDialogueSyntax[];

	constructor(
		range: GDCSyntaxRange,
		character: GDCCharacterSyntax | null,
		dialogues: GDCDialogueSyntax[],
		parents: string[] = []
	) {
		super(range);
		this.character = character;
		this.parents = parents;
		this.dialogues = dialogues;
	}
}

export class GDCCharacterSyntax extends GDCSyntaxNode {
	readonly identifier: string;

	constructor(range: GDCSyntaxRange, identifier: string) {
		super(range);
		this.identifier = identifier;
	}
}

export class GDCDialogueSyntax extends GDCSyntaxNode {
	readonly identifier: string;
	readonly speakerOverride: string | null;
	readonly instructions: GDCInstructionSyntax[];

	constructor(
		range: GDCSyntaxRange,
		identifier: string,
		instructions: GDCInstructionSyntax[],
		speakerOverride: string | null = null
	) {
		super(range);
		this.identifier = identifier;
		this.speakerOverride = speakerOverride;
		this.instructions = instructions;
	}
}

export abstract class GDCInstructionSyntax extends GDCSyntaxNode {}

export class GDCSaySyntax extends GDCInstructionSyntax {
	readonly text: string;
	readonly speakerOverride: string | null;
	readonly autoAdvance: number | null;
	readonly autoAdvanceUnit: GDCWaitUnit;

	constructor(
		range: GDCSyntaxRange,
		text: string,
		speakerOverride: string | null = null,
		autoAdvance: number | null = null,
		autoAdvanceUnit: GDCWaitUnit = "seconds"
	) {
		super(range);
		this.text = text;
		this.speakerOverride = speakerOverride;
		this.autoAdvance = autoAdvance;
		this.autoAdvanceUnit = autoAdvanceUnit;
	}
}

export class GDCSpeakerSyntax extends GDCInstructionSyntax {
	readonly speaker: string;

	constructor(range: GDCSyntaxRange, speaker: string) {
		super(range);
		this.speaker = speaker;
	}
}

export class GDCWaitSyntax extends GDCInstructionSyntax {
	readonly duration: number;
	readonly unit: GDCWaitUnit;

	constructor(range: GDCSyntaxRange, duration: number, unit: GDCWaitUnit = "seconds") {
		super(range);
		this.duration = duration;
		this.unit = unit;
	}
}

export class GDCEventSyntax extends GDCInstructionSyntax {
	readonly identifier: string;

	constructor(range: GDCSyntaxRange, identifier: string) {
		super(range);
		this.identifier = identifier;
	}
}

export class GDCSwitchSyntax extends GDCInstructionSyntax {
	readonly identifier: string;

	constructor(range: GDCSyntaxRange, identifier: string) {
		super(range);
		this.identifier = identifier;
	}
}

export class GDCChoiceSyntax extends GDCInstructionSyntax {
	readonly options: GDCChoiceOptionSyntax[];

	constructor(range: GDCSyntaxRange, options: GDCChoiceOptionSyntax[]) {
		super(range);
		this.options = options;
	}
}

export class GDCChoiceOptionSyntax extends GDCSyntaxNode {
	readonly text: string;
	readonly instructions: GDCInstructionSyntax[];

	constructor(range: GDCSyntaxRange, text: string, instructions: GDCInstructionSyntax[]) {
		super(range);
		this.text = text;
		this.instructions = instructions;
	}
}

export class GDCEndSyntax extends GDCInstructionSyntax {}
