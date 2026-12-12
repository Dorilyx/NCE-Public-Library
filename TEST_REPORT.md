# NCE v0.1.1-alpha — Validation

Target: Minecraft Java Edition 26.4 (data pack format 129.0).

## Static checks

Run `node test.cjs` to verify the default and custom dummy items, component preservation, shared failure routing, output invariance, invalid configuration rejection, recipe collision detection and MIT notice inclusion. The two-recipe example contains 45 files, including the license notice.

The release archive and example datapack pass ZIP integrity checks. All generated JSON parses, and the editor embeds the same engine and compiler as the command-line build.

## Runtime test scope

Minecraft runtime and command/registry compatibility require verification. Test manual valid and invalid crafts, repeated mixed crafts, shift-click, hotbar/offhand transfer, full inventories, drops and concurrent players. Check output counts, consumed inputs and unresolved tokens. Automated Crafters and container outputs are outside the supported scope.

The editor's tooltip is illustrative. Custom model rendering depends on the installed resource pack.
