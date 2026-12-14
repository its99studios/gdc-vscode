import { test } from "node:test";
import { strict as assert } from "node:assert";
import { GDCParser } from "./gdc_parser";
import { GDCV1Parser } from "./gdc_v1_parser";
import { GDCAnalyzer } from "./gdc_analyzer";
import {
	GDCChoiceSyntax,
	GDCEndSyntax,
	GDCSaySyntax,
	GDCWaitSyntax
} from "./gdc_syntax";

const validSource = `extends Parent, OtherParent
character Hero

dialogue introduction as "The Narrator":
	say "Hello!"
	autoadvance 0pf
	wait 0f
	wait 1.25
	choice:
		"Finish":
			say "Goodbye."
			end
	end

dialogue second as Hero:
	wait 2pf
	end
`;

test("parses GDC v2 inheritance and dialogue speaker overrides", () => {
	const result = GDCParser.parse(validSource);
	assert.equal(result.successful, true, result.diagnostics.map(d => d.message).join("\n"));
	assert.deepEqual(result.syntax.parents, ["Parent", "OtherParent"]);
	assert.equal(result.syntax.character?.identifier, "Hero");
	assert.equal(result.syntax.dialogues[0].speakerOverride, "The Narrator");
	assert.equal(result.syntax.dialogues[1].speakerOverride, "Hero");
});

test("parses seconds, process-frame, and physics-frame waits", () => {
	const result = GDCParser.parse(validSource);
	assert.equal(result.successful, true, result.diagnostics.map(d => d.message).join("\n"));
	const waits = result.syntax.dialogues[0].instructions.filter(
		instruction => instruction instanceof GDCWaitSyntax
	) as GDCWaitSyntax[];
	assert.deepEqual(waits.map(wait => [wait.duration, wait.unit]), [
		[0, "frames"],
		[1.25, "seconds"]
	]);
	const secondWait = result.syntax.dialogues[1].instructions[0] as GDCWaitSyntax;
	assert.equal(secondWait.duration, 2);
	assert.equal(secondWait.unit, "physics_frames");
});

test("attaches frame-based autoadvance to the preceding say", () => {
	const result = GDCParser.parse(validSource);
	assert.equal(result.successful, true, result.diagnostics.map(d => d.message).join("\n"));
	const say = result.syntax.dialogues[0].instructions[0] as GDCSaySyntax;
	assert.equal(say.autoAdvance, 0);
	assert.equal(say.autoAdvanceUnit, "physics_frames");
});

test("preserves nested end instructions inside choice options", () => {
	const result = GDCParser.parse(validSource);
	assert.equal(result.successful, true, result.diagnostics.map(d => d.message).join("\n"));
	const dialogue = result.syntax.dialogues[0];
	const choice = dialogue.instructions.find(
		instruction => instruction instanceof GDCChoiceSyntax
	) as GDCChoiceSyntax;
	assert.ok(choice.options[0].instructions.some(instruction => instruction instanceof GDCEndSyntax));
	assert.ok(dialogue.instructions.at(-1) instanceof GDCEndSyntax);
});

test("rejects fractional frame durations", () => {
	const result = GDCParser.parse(`character Hero
dialogue intro:
	wait 1.5f
	end
`);
	assert.equal(result.successful, false);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("whole number")));
});

test("rejects unsupported wait suffixes", () => {
	const result = GDCParser.parse(`character Hero
dialogue intro:
	wait 1ms
	end
`);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("Supported wait suffixes")));
});

test("rejects spaces used for indentation", () => {
	const result = GDCParser.parse("character Hero\ndialogue intro:\n    wait 1\n\tend\n");
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("tabs, not spaces")));
});

test("rejects duplicate and self-referential parents", () => {
	const result = GDCParser.parse(`extends Parent, Parent
character Hero
dialogue intro:
	say "Hello"
	end
`);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("listed more than once")));

	const semanticDiagnostics = GDCAnalyzer.analyze(`extends Hero
character Hero
dialogue intro:
	say "Hello"
	end
`);
	assert.ok(semanticDiagnostics.some(diagnostic => diagnostic.message.includes("cannot extend itself")));
});

test("requires a dialogue-level end instruction", () => {
	const result = GDCParser.parse(`character Hero
dialogue intro:
	say "Hello"
`);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("missing its 'end'")));
});

const validV1Source = `character ExampleGuy

dialogue introduction:
	say "Hello there!"
	autoadvance 0.5
	speaker Player
	say "I'm here for a reason."
	wait 1.25
	choice:
		"YES":
			event start_fight
			end
	end

dialogue follow_up:
	switch introduction
	end
`;

test("parses legacy GDC v1 .ngdc files", () => {
	const result = GDCV1Parser.parse(validV1Source);
	assert.equal(result.successful, true, result.diagnostics.map(d => d.message).join("\n"));
	assert.equal(result.syntax.character?.identifier, "ExampleGuy");
	assert.equal(result.syntax.dialogues.length, 2);
	assert.ok(result.syntax.dialogues[0].instructions.some(instruction => instruction instanceof GDCChoiceSyntax));
});

test("rejects GDC v2 inheritance in v1 files", () => {
	const result = GDCV1Parser.parse(`extends Parent
character Hero
dialogue intro:
	say "Hello"
	end
`);
	assert.ok(result.diagnostics.length > 0);
});

test("rejects GDC v2 dialogue speaker overrides in v1 files", () => {
	const result = GDCV1Parser.parse(`character Hero
dialogue intro as "Narrator":
	say "Hello"
	end
`);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("Invalid dialogue declaration")));
});

test("rejects GDC v2 frame durations in v1 files", () => {
	const result = GDCV1Parser.parse(`character Hero
dialogue intro:
	wait 1f
	end
`);
	assert.ok(result.diagnostics.some(diagnostic => diagnostic.message.includes("Unknown instruction")));
});

test("the analyzer selects the v1 parser for legacy documents", () => {
	const diagnostics = GDCAnalyzer.analyze(validV1Source, "v1");
	assert.equal(
		diagnostics.some(diagnostic => diagnostic.severity === "error"),
		false,
		diagnostics.map(diagnostic => diagnostic.message).join("\\n")
	);
});
