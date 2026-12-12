Novaterra Crafting Engine (NCE)
===============================

v0.1.1-alpha | Minecraft Java Edition 26.4 | Data pack format 129.0 | MIT

NCE is a standalone datapack library for component-aware crafting through Minecraft's
native crafting interface. It combines vanilla recipes, advancement triggers, item
predicates, function macros and loot tables to validate custom ingredients and deliver
configured outputs. Recipe Studio is a self-contained, offline editor that generates
complete datapacks without requiring command or advancement authoring.

Quick start
-----------

1. Open NCE_Recipe_Studio.html in a modern desktop browser.
2. Set a unique pack namespace and recipe ID. Select shaped or shapeless crafting, enter
   letters A–I into the grid, and assign each letter a base item and optional
   custom-data predicate.
3. Set the output item and components, then select Add / update recipe. Repeat for
   additional recipes.
4. Configure the pack's dummy item and select Validate & download datapack.
5. Place the exported ZIP in the world's datapacks directory and run /reload. Check the
   game log and test in survival mode in a disposable world.
6. Select Download configuration to save the editable JSON. Use Open saved configuration
   to resume editing. Replace the previous generated datapack when exporting an update.

The library ZIP is a development toolkit; only the exported datapack or included example
datapack belongs in the world's datapacks directory. The editor runs locally without
external dependencies. Custom preview models require a matching resource pack.

How NCE works
-------------

1. Native recipe matching
-------------------------

A generated shaped or shapeless recipe specifies the underlying Minecraft item IDs and
arrangement. Vanilla displays a provisional knowledge-book item whenever the base recipe
matches. This token has a recipe-specific minecraft:custom_data marker (nce_token) and
an unverified-result tooltip. It may use a custom item model for its preview.

The preview appears even when an ingredient has missing or incorrect components. It
represents a potential craft, not a validated output. An arrangement that does not match
any NCE native recipe does not produce an NCE token.

2. Component validation
-----------------------

Taking the provisional result consumes the ingredients under vanilla crafting rules and
triggers minecraft:recipe_crafted. NCE generates an advancement that matches both the
recipe ID and the required ingredient predicates, alongside a recipe-only advancement
that detects attempts regardless of component validity.

Ingredient predicates support partial minecraft:custom_data matching (SNBT) and exact
component values (advanced JSON). An ingredient without a predicate accepts any
component state. Predicates match an unordered collection of ingredient stacks, so
component identity is not tied to a specific slot even in a shaped recipe. Repeated
ingredient symbols generate repeated predicates.

3. Successful output
--------------------

When validation succeeds, the reward function sets a player- and recipe-specific success
tag and delivers the configured item through a loot table. Delivery checks for the
matching token in the cursor, offhand, inventory or attributable nearby drops. A
deferred cleanup removes residual tokens. Each recipe produces one configured item per
successful craft; input components are not automatically copied or merged.

4. Failed output
----------------

When the native recipe matches but the component requirements are not satisfied, the
ingredients are still consumed. Deferred cleanup attempts to replace the matching
provisional token with the pack's configured dummy item. There is no ingredient refund.
A failed craft and a nonmatching base recipe are separate cases.

5. Deferred cleanup
-------------------

Recipe-specific minecraft:tick advancements handle failure notices and cleanup after the
crafting event. The functions revoke the appropriate advancements to rearm the
callbacks, remove temporary success state and clear recipe tokens. NCE does not register
a global #minecraft:tick function, but its deferred advancement triggers still perform
tick-based evaluation. Each recipe adds two such advancements.

Recipe configuration
--------------------

The top-level JSON contains namespace, failure_item (optional) and recipes. Recipe IDs
may use lowercase letters, digits, underscores, hyphens and slash-separated paths.
Namespaces must be unique across installed NCE packs.

Field                   Purpose
----------------------  -------------------------------------------------
id, title               Recipe identifier and preview name
type                    shaped or shapeless
pattern, key            Shaped grid (up to 3 × 3) and symbol definitions
ingredients             Shapeless list (1–9 ingredient entries)
Ingredient item         Concrete namespaced item ID
Ingredient custom_data  Partial SNBT compound, e.g. {charge:1b}
Ingredient components   Exact component-value predicates
output                  Item ID and optional component object; count is 1
preview_model           Optional resource-pack item model ID

Ingredient custom_data is an SNBT string; output and dummy minecraft:custom_data are
JSON objects. SNBT numeric types matter: 1b is a byte, distinct from 1 (an integer). The
nce_token custom-data key is reserved for provisional tokens. Tags and alternative
ingredient lists are outside the current recipe schema.

Use Advanced JSON for exact ingredient components or complex output text styling.
Editing a complex output name in the basic form can normalize its formatting. The
compiler checks configuration structure and collisions within the current collection;
registry IDs and full component/SNBT syntax require in-game validation.

Dummy item configuration
------------------------

A single configurable failure item is shared across all recipes in an exported pack.
Recipe Studio supports the base item, name and color, multiline lore, model, glint,
custom data and additional components. The neutral default is paper named Failed Craft.
It is independent of the provisional knowledge-book token.

Example failure_item object:


{
  "item": "minecraft:flint",
  "components": {
    "minecraft:custom_name": {
      "text": "Fractured Catalyst",
      "color": "dark_gray",
      "italic": false
    },
    "minecraft:custom_data": {"demo_failed_catalyst": true}
  }
}


Omit components for an ordinary item. The count must be 1; air, knowledge books and the
reserved nce_token marker are excluded. Choose a low-value item distinct from successful
outputs. Basic dummy fields override matching additional components; complex imported
name/lore values remain in Additional components. The tooltip preview does not render
custom models. Configurations without failure_item use the neutral default.

Example datapack
----------------

Install NCE_Example_Datapack_0.1.1-alpha.zip in a test world, or load the two examples
in Recipe Studio.

- Craft an amethyst shard with a glow ink sac to obtain a Charged Crystal, marked with
  nce_demo_charge:1b.
- Place the Charged Crystal above an iron sword. Taking the preview should yield a
  Charged Blade.
- Repeat with an ordinary amethyst shard. The preview remains visible, but taking it
  should yield the configured Fractured Catalyst dummy item instead.

Direct test ingredient:


/give @s minecraft:amethyst_shard[minecraft:custom_data={nce_demo_charge:1b}]


Command-line build and file structure
-------------------------------------

Node.js 18 or later can compile configurations locally without npm dependencies:


node build.cjs example.json my_datapack.zip
node test.cjs


The library contains the standalone HTML editor, compiler.js, shared function templates
in engine.js, the CLI, regression tests and an example configuration. Generated
datapacks contain:


pack.mcmeta
NCE-LICENSE.txt
data/<namespace>/
  recipe/nce/<id>.json
  advancement/crafting/nce/<id>/
  function/advancement/crafting/nce/<id>/
  function/advancement/crafting/shared/
  loot_table/nce/output/<id>.json
  loot_table/nce/failure_item.json


Shared functions are generated once per pack. The diagnostic player tag
<namespace>.nce.debug enables trace messages. Recipe IDs and namespaces should remain
stable when updating a pack. NCE's MIT notice is included in generated datapacks; it
covers the bundled NCE software, not independently authored recipe content.

Compatibility and reliability
-----------------------------

The alpha targets Java 26.4 and manual single crafts. Component-aware validation occurs
after vanilla accepts the recipe; it does not cancel invalid crafts or modify the native
preview. Vanilla remainder and mirror/offset behavior are retained. Recipes with
identical native ingredients and matching layouts cannot be distinguished by components
alone. The compiler rejects internal duplicate, mirrored and overlapping
shaped/shapeless recipes; it does not scan vanilla or external packs for conflicts.

Rapid or bulk crafting can share per-recipe success state before cleanup. Ownerless
dropped tokens may remain unresolved. Automated Crafter blocks, hoppers and container
outputs are outside the supported scope; a best-effort Crafter callback may remove
nearby unowned tokens without delivering a dummy. Recipe unlocks are revoked during
cleanup, so limited crafting and recipe-book behavior need separate testing.

The generated files have static regression coverage. Minecraft runtime behavior, command
parsing and component codecs require verification. Test valid and invalid single crafts,
rapid mixed crafts, shift-click, hotbar/offhand, full inventories, dropped items and
simultaneous multiplayer use before production deployment. See TEST_REPORT.md.

License and references
----------------------

NCE is distributed under the MIT License (LICENSE).

- Minecraft Java Edition 26.4 technical changes: https://www.minecraft.net/pl-pl/article/minecraft-java-edition-26-4
- Minecraft advancement definition: https://minecraft.wiki/w/Advancement_definition
