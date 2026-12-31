using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Visuals.Styles;

internal static class JournalUiTextures
{
    public const string ClassTitleFrame = "ProgressionJournal/Assets/UI/Classes/ClassTitleFrame";
    public const string ClassTitleShade = "ProgressionJournal/Assets/UI/Classes/ClassTitleShade";
    public const string Back = "ProgressionJournal/Assets/UI/Icons/Back";
    public const string Close = "ProgressionJournal/Assets/UI/Icons/Close";
    public const string MouseLeft = "ProgressionJournal/Assets/UI/Icons/MouseLeft";
    public const string MouseRight = "ProgressionJournal/Assets/UI/Icons/MouseRight";
    public const string JournalButtonIcon = "ProgressionJournal/Assets/UI/JournalButtonIcon";
    public const string ConditionPanelFrame = "ProgressionJournal/Assets/UI/Panels/ConditionPanelFrame";
    public const string InsetBackground = "ProgressionJournal/Assets/UI/Panels/InsetBackground";
    public const string VolumetricPanelBackground = "ProgressionJournal/Assets/UI/Panels/VolumetricPanelBackground";
    public const string VolumetricPanelFrame = "ProgressionJournal/Assets/UI/Panels/VolumetricPanelFrame";
    public const string WindowFrame = "ProgressionJournal/Assets/UI/Panels/WindowFrame";
    public const string ProgressionModeOff = "ProgressionJournal/Assets/UI/Stages/ProgressionMode-Off";
    public const string ProgressionModeOn = "ProgressionJournal/Assets/UI/Stages/ProgressionMode-On";
    public const string ItemSlot = "ProgressionJournal/Assets/UI/Slots/ItemSlot";
    public const string SourceCardFrame = "ProgressionJournal/Assets/UI/Sources/SourceCardFrame";
    public const string SourceHeaderDivider = "ProgressionJournal/Assets/UI/Sources/SourceHeaderDivider";
    public const string SourceTokenConditionFrame = "ProgressionJournal/Assets/UI/Sources/SourceTokenConditionFrame";
    public const string StageButtonNormal = "ProgressionJournal/Assets/UI/Stages/StageButton-Normal";
    public const string StageButtonHover = "ProgressionJournal/Assets/UI/Stages/StageButton-Hover";
    public const string StageButtonSelected = "ProgressionJournal/Assets/UI/Stages/StageButton-Selected";
    public const string StageButtonLocked = "ProgressionJournal/Assets/UI/Stages/StageButton-Locked";
    public const string TooltipMarker = "ProgressionJournal/Assets/UI/Tooltips/TooltipMarker";

    public const string SavedBuildBackground = "Images/MapBG5";
    public const string VanillaProfileIcon = "Images/UI/WorldCreation/Seed_Normal";
    public const string WorkshopWorlds = "Images/UI/Workshop/HubWorlds";
    public const string Achievements = "Images/UI/Achievements";
    public const string LockedStage = "Images/UI/Bestiary/Icon_Locked";
    public const string BestiaryStar = "Images/UI/Bestiary/Icon_Rank_Light";
    public const string BestiaryFilter = "Images/UI/Bestiary/Icon_Tags_Shadow";
    public const string CraftingToggle = "Images/UI/Craft_Toggle_0";
    public const string ExportIcon = "Images/UI/IconQuickload";
    public const string Scrollbar = "Images/UI/Scrollbar";
    public const string ScrollbarInner = "Images/UI/ScrollbarInner";

    internal static class Build
    {
        public static readonly Asset<Texture2D> Save = Load("Icons/BuildSave");
        public static readonly Asset<Texture2D> Filter = Load("Icons/BuildFilter");
        public static readonly Asset<Texture2D> Sort = Load("Icons/BuildSort");
        public static readonly Asset<Texture2D> Stage = Load("Icons/BuildStage");
        public static readonly Asset<Texture2D> All = Load("Icons/BuildAll");
        public static readonly Asset<Texture2D> Vanilla = Load("Icons/BuildVanilla");
        public static readonly Asset<Texture2D> Mods = Load("Icons/BuildMods");
        public static readonly Asset<Texture2D> Melee = Load("Icons/BuildMelee");
        public static readonly Asset<Texture2D> Ranged = Load("Icons/BuildRanged");
        public static readonly Asset<Texture2D> Magic = Load("Icons/BuildMagic");
        public static readonly Asset<Texture2D> Summon = Load("Icons/BuildSummon");
        public static readonly Asset<Texture2D> Other = Load("Icons/BuildOther");
        public static readonly Asset<Texture2D> Reset = Load("Icons/BuildReset");
        public static readonly Asset<Texture2D> SortAscending = Load("Icons/BuildSortAscending");
        public static readonly Asset<Texture2D> SortDescending = Load("Icons/BuildSortDescending");
        private static readonly Asset<Texture2D> Normal = Load("Panels/BuildOption-Normal");
        private static readonly Asset<Texture2D> Hover = Load("Panels/BuildOption-Hover");
        private static readonly Asset<Texture2D> Selected = Load("Panels/BuildOption-Selected");

        internal static Texture2D GetOptionTexture(bool active, bool hovered) =>
            (active ? Selected : hovered ? Hover : Normal).Value;

        private static Asset<Texture2D> Load(string path) =>
            ModContent.Request<Texture2D>($"ProgressionJournal/Assets/UI/{path}", AssetRequestMode.ImmediateLoad);
    }
}
