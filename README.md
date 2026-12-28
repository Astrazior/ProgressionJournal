# Progression Journal

Client-side progression helper for Terraria/tModLoader.

Steam Workshop:
https://steamcommunity.com/sharedfiles/filedetails?id=3710545729

## What it does

- Shows equipment first unlocked by each boss or combat event
- Shows combat buffs and utility information
- Shows item acquisition sources: drops, shops, recipes, stations, conditions
- Supports selectable built-in progression profiles
- Includes bundled Calamity, Thorium, and Fargo's Souls profiles
- Built-in profiles can define their own classes, stages, unlock conditions, and recommendation tiers

## Project notes

- tModLoader version: `1.4.4`
- Language: C#
- Main curated data is currently stored in `Data/Repositories/`
- Stage logic is in `Data/Catalogs/ProgressionStageCatalog.cs`
- Item source resolution is in `Data/Resolvers/JournalItemSourceResolver.cs`

## Build

Open tModLoader and use `Workshop -> Develop Mods -> Build + Reload`.

## Offline DLL lookup

Run from the repository root in PowerShell with the .NET 8 SDK and the local tModLoader installation.
This tool runs independently of `/pjexport`. It reads the main DLL of a modern `.tmod` or a standalone
managed DLL with Mono.Cecil, without running mod code. Pass the exact build you are investigating.

```powershell
dotnet build Tools/DllIndex
$tool = 'Tools/DllIndex/bin/Debug/net8.0/DllIndex.dll'
$mod = 'C:\path\to\CalamityMod.tmod'
$index = dotnet $tool $mod
rg -F 'ItemType<CausticCroakerStaff>' $index
rg '^AresBody::DefineExoMechLoot\t' $index
```

Each row gives the referenced symbol, containing method, method token and **all** matching IL offsets.
Use the token from that same build to read one method, or add an offset to see up to eight instructions
on either side. For example, with CalamityMod 2.2.4, use `dotnet $tool $mod 060044D9 IL_003f`.
Follow helpers by searching for their `Type::Method` in the first column.

The index is cached in `.profile-check/dll-index` by DLL content hash. Re-run the index command after
updates. Short target names can collide across namespaces and overloads. Check the full IL before drawing
conclusions. References alone cannot establish drop conditions, and dynamic or numeric IDs may have no
named reference.

## API

External mods can register additional journal entries through `Mod.Call`.

- `GetApiVersion`
- `RegisterEntry`
- `RegisterUnlockCondition`

Register external entries in `PostSetupContent`.

`RegisterEntry` arguments:

1. `key`
2. `category`
3. `classes`
4. `itemGroups`
5. `evaluations`
6. optional `eventCategory`
7. optional `isSupportWeapon`

Enums can be passed as enum values, names, or integers.

Example:

```csharp
public override void PostSetupContent()
{
    if (!ModLoader.TryGetMod("ProgressionJournal", out Mod journal))
    {
        return;
    }

    journal.Call(
        "RegisterEntry",
        "ExampleMod.ExampleBlade",
        "Weapon",
        "Melee",
        new[] { ItemType<Items.Weapons.ExampleBlade>() },
        new object[] { new object[] { "PostEyeOfCthulhu", "Recommended" } });
}
```

`RegisterUnlockCondition` can provide a runtime condition referenced by bundled content.
`RegisterEntry` adds entries to the built-in vanilla profile.

Built-in mod profiles are stored as `Profiles/Mods/<InternalModName>/profile.json`.
Profile builds store `profileId`, `classId`, and `stageId`; old build JSON is migrated from
the former `combatClass` field when it is imported or saved again.

## Built-in profile generation

Each supported mod has one self-contained directory under
`Profiles/Mods/<InternalModName>`. `profile.json` is the only file packaged into the mod;
the snapshot, support data, agent rules, recommendations, review, and report remain
development files.

1. Start tModLoader with the supported mods enabled.
2. Run `/pjexport <InternalModName>` once for each supported mod or mod version.
3. Build the stage-neutral `knowledge.json`, profile, and review.
4. Fill unresolved decisions in that mod's `agent-rules.json` and rebuild:

```powershell
node Tools\BuildModProfiles.mjs CalamityMod
node Tools\BuildModProfiles.mjs --all
node Tools\TestProfileGenerator.mjs
node Tools\TestModProfilePipeline.mjs
```

Anything the generator cannot place without guessing is excluded from automatic availability
and written to that mod's `review.json`. Every rule or ignored issue in `agent-rules.json`
must contain an official source URL, source version or revision, check date, and explanation.
The single build command applies those rules, writes the review and report, audits cross-mod
paths, validates the result, and regenerates `profile.json`.

`knowledge.json` preserves all exported items, NPCs, recipes, drops, shops, fishing facts,
runtime availability observations, and vanilla classifications without assigning final stages.
The stage generator consumes this knowledge layer; `snapshot.json` is only used to refresh it.
Changing generator logic or manual rules only requires rerunning the Node build; `/pjexport` is
needed again only when the loaded mod/runtime data changes or the snapshot schema gains new facts.

`recommendations.json` is display-only data. It can annotate entries but never creates or
moves availability evaluations. Boss order and other structural facts live in `support.json`;
verified exceptions and facts that tModLoader cannot expose live in `agent-rules.json`.

## License

MIT. See `LICENSE`.
